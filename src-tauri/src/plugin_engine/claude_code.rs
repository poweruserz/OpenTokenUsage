//! Has Claude Code renew its own login. The access token lasts 8 hours and only Claude Code renews it (`ownsLogin` in
//! `plugins/claude/plugin.js`), so whoever uses Claude in the browser or on the phone would see old numbers until they
//! next ran it. `claude auth status` is asked to renew an expired login under Claude Code's own lock: no turn, no hook,
//! no usage spent. A zero exit is not enough: the stored login counts as renewed only when its `expiresAt` is still
//! ahead.

use super::host_api::{captured_output_with_timeout, named_version, resolve_env_value, silent_command};
use std::ffi::OsStr;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

/// Older ones could leave before the renewed login was saved, which signs the user out (fixed in 2.1.317).
const SAVES_BEFORE_LEAVING: [u32; 3] = [2, 1, 317];
/// Claude Code waits 8 s for Anthropic's answer and loses the login when it comes later, so it is only asked while
/// that same endpoint answers quickly.
const ANSWERS_WITHIN: Duration = Duration::from_secs(2);
const TOKEN_ENDPOINT: &str = "https://platform.claude.com/v1/oauth/token";
const VERSION_TIMEOUT: Duration = Duration::from_secs(5);
/// A little over those 8 s.
const RENEW_TIMEOUT: Duration = Duration::from_secs(12);
/// All of it, with room for the usage read that follows. A probe with less time left doesn't start.
const TIME_NEEDED: Duration = Duration::from_secs(19);
/// Between two tries: one that didn't help (a login that needs a sign-in) won't help a minute later either.
const RETRY_AFTER: Duration = Duration::from_secs(30 * 60);
/// They would answer for the login Claude Code keeps, which then isn't renewed.
const OTHER_LOGINS: [&str; 3] = ["CLAUDE_CODE_OAUTH_TOKEN", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_API_KEY"];

static LAST_TRY: Mutex<Option<Instant>> = Mutex::new(None);

/// Whether Claude Code left a login whose access token is still current. A zero exit from
/// `claude auth status` does not count: that command can report a stored login and leave an
/// expired access token in place.
pub(crate) fn renew_login(time_left: Duration) -> bool {
    if time_left < TIME_NEEDED || !due(*LAST_TRY.lock().unwrap_or_else(|e| e.into_inner()), Instant::now()) {
        return false;
    }
    let Some(program) = installed() else {
        return false;
    };
    let mut version = silent_command(&program);
    version.arg("--version").stdin(Stdio::null());
    let saves = captured_output_with_timeout(&mut version, VERSION_TIMEOUT)
        .is_ok_and(|output| saves_before_leaving(&String::from_utf8_lossy(&output.stdout)));
    if !saves || !endpoint_answers(claude_code_proxy()) {
        return false;
    }
    *LAST_TRY.lock().unwrap_or_else(|e| e.into_inner()) = Some(Instant::now());
    let mut status = auth_status(&program, resolve_env_value("CLAUDE_CONFIG_DIR"));
    match run_to_its_end(&mut status, RENEW_TIMEOUT) {
        Ok(true) if stored_login_is_current() => true,
        Ok(true) => {
            log::warn!("[plugin:claude] claude auth status left the login expired");
            false
        }
        Ok(false) => false,
        Err(err) => {
            log::warn!("[plugin:claude] claude auth status failed: {}", err.kind());
            false
        }
    }
}

fn credentials_path() -> Option<PathBuf> {
    if let Some(dir) = resolve_env_value("CLAUDE_CONFIG_DIR") {
        return Some(PathBuf::from(dir).join(".credentials.json"));
    }
    dirs::home_dir().map(|home| home.join(".claude").join(".credentials.json"))
}

fn now_ms() -> Option<i64> {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .ok()
        .and_then(|elapsed| i64::try_from(elapsed.as_millis()).ok())
}

/// The stored access token is still usable. The token itself is not logged.
fn login_is_current(text: &str, now_ms: i64) -> bool {
    let Ok(value) = serde_json::from_str::<serde_json::Value>(text) else {
        return false;
    };
    let Some(expires) = value
        .get("claudeAiOauth")
        .and_then(|oauth| oauth.get("expiresAt"))
        .and_then(|expires| {
            expires
                .as_i64()
                .or_else(|| expires.as_u64().and_then(|n| i64::try_from(n).ok()))
        })
    else {
        return false;
    };
    expires > now_ms
}

fn stored_login_is_current() -> bool {
    let Some(path) = credentials_path() else {
        return false;
    };
    login_file_is_current(&path, now_ms().unwrap_or(i64::MAX))
}

fn login_file_is_current(path: &Path, now_ms: i64) -> bool {
    std::fs::read_to_string(path).is_ok_and(|text| login_is_current(&text, now_ms))
}

fn due(last_try: Option<Instant>, now: Instant) -> bool {
    last_try.is_none_or(|at| now.duration_since(at) >= RETRY_AFTER)
}

fn saves_before_leaving(version_output: &str) -> bool {
    named_version(version_output).is_some_and(|version| version >= SAVES_BEFORE_LEAVING)
}

/// The proxy Claude Code goes through: only these variables name one.
fn claude_code_proxy() -> Option<String> {
    ["HTTPS_PROXY", "HTTP_PROXY"]
        .into_iter()
        .find_map(|name| std::env::var(name).ok().filter(|url| !url.is_empty()))
}

/// Any answer will do, it is asked without a login. It has to take Claude Code's way out: a quick answer through this
/// app's proxy (Settings → App) or Windows' says nothing about a connection that uses neither.
fn endpoint_answers(proxy: Option<String>) -> bool {
    let mut client = reqwest::blocking::Client::builder().timeout(ANSWERS_WITHIN).no_proxy();
    if let Some(url) = proxy {
        let Ok(proxy) = reqwest::Proxy::https(url) else {
            return false;
        };
        client = client.proxy(proxy.no_proxy(reqwest::NoProxy::from_env()));
    }
    client.build().is_ok_and(|client| client.get(TOKEN_ENDPOINT).send().is_ok())
}

/// `config_dir` is the folder the plugin reads the login from: a `CLAUDE_CONFIG_DIR` set in Windows since this app
/// started isn't in the environment the command inherits, and it would renew another folder's login.
fn auth_status(program: &str, config_dir: Option<String>) -> Command {
    let mut command = silent_command(program);
    command
        .args(["auth", "status"])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    for name in OTHER_LOGINS {
        command.env_remove(name);
    }
    if let Some(dir) = config_dir {
        command.env("CLAUDE_CONFIG_DIR", dir);
    }
    command
}

/// Waits for the command, but never ends it: Claude Code stopped in the middle of a renewal loses the login.
fn run_to_its_end(command: &mut Command, timeout: Duration) -> std::io::Result<bool> {
    let mut child = command.spawn()?;
    let start = Instant::now();
    while start.elapsed() < timeout {
        if let Some(status) = child.try_wait()? {
            return Ok(status.success());
        }
        std::thread::sleep(Duration::from_millis(50));
    }
    Ok(false)
}

fn installed() -> Option<String> {
    let path = std::env::var_os("PATH").unwrap_or_default();
    // Where the two installers put it, for when that folder isn't on this app's `PATH`.
    let usual = [
        dirs::home_dir().map(|home| home.join(".local").join("bin")),
        dirs::data_dir().map(|roaming| roaming.join("npm")),
    ];
    find_in(&path, usual.into_iter().flatten()).map(|exe| exe.to_string_lossy().into_owned())
}

/// The `claude` a terminal would start. Never one in `WindowsApps`: there it is the Claude desktop app, which opens.
fn find_in(path: &OsStr, usual: impl IntoIterator<Item = PathBuf>) -> Option<PathBuf> {
    std::env::split_paths(path)
        .chain(usual)
        .filter(|dir| dir.is_absolute() && !dir.to_string_lossy().to_ascii_lowercase().contains("windowsapps"))
        .flat_map(|dir| [dir.join("claude.exe"), dir.join("claude.cmd")])
        .find(|exe| exe.is_file())
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Folder(PathBuf);
    impl Folder {
        fn new() -> Self {
            let dir = std::env::temp_dir().join(format!("otu-claude-code-{}", uuid::Uuid::new_v4().simple()));
            std::fs::create_dir_all(&dir).expect("folder");
            Self(dir)
        }
        fn with(&self, sub: &str, file: &str, text: &str) -> PathBuf {
            let dir = self.0.join(sub);
            std::fs::create_dir_all(&dir).expect("folder");
            std::fs::write(dir.join(file), text).expect("file");
            dir
        }
    }
    impl Drop for Folder {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn only_a_version_that_saves_the_login_before_leaving_is_asked() {
        for good in ["2.1.317 (Claude Code)", "2.1.358 (Claude Code)\r\n", "2.2.0", "3.0.0"] {
            assert!(saves_before_leaving(good), "{good}");
        }
        for bad in ["2.1.316 (Claude Code)", "1.9.400", "", "claude"] {
            assert!(!saves_before_leaving(bad), "{bad}");
        }
    }

    #[test]
    fn a_login_counts_as_renewed_only_while_its_access_token_is_current() {
        let now = 1_800_000_000_000;
        let current = r#"{"claudeAiOauth":{"expiresAt":1800000000001}}"#;
        let expired = r#"{"claudeAiOauth":{"expiresAt":1800000000000}}"#;
        assert!(login_is_current(current, now));
        assert!(!login_is_current(expired, now));
        assert!(!login_is_current("{}", now));
        assert!(!login_is_current("not json", now));

        let folder = Folder::new();
        let path = folder.0.join(".credentials.json");
        std::fs::write(&path, expired).expect("expired login");
        assert!(!login_file_is_current(&path, now));
        std::fs::write(&path, current).expect("current login");
        assert!(login_file_is_current(&path, now));
    }

    #[test]
    fn a_try_that_did_not_help_is_not_repeated_for_half_an_hour() {
        let now = Instant::now() + RETRY_AFTER;
        assert!(due(None, now));
        assert!(!due(Some(now - RETRY_AFTER + Duration::from_secs(1)), now));
        assert!(due(Some(now - RETRY_AFTER), now));
    }

    #[test]
    fn too_little_probe_time_starts_nothing() {
        assert!(!renew_login(TIME_NEEDED - Duration::from_millis(1)));
        assert!(LAST_TRY.lock().unwrap().is_none());
        assert!(VERSION_TIMEOUT + ANSWERS_WITHIN + RENEW_TIMEOUT <= TIME_NEEDED);
    }

    #[test]
    fn finds_what_a_terminal_would_start_but_never_the_desktop_app() {
        let folder = Folder::new();
        let app = folder.with(r"Microsoft\WindowsApps", "claude.exe", "");
        let npm = folder.with("npm", "claude.cmd", "");
        let native = folder.with("bin", "claude.exe", "");
        let on_path = |dirs: &[&PathBuf]| std::env::join_paths(dirs).expect("path");

        assert_eq!(find_in(&on_path(&[&app, &npm, &native]), []), Some(npm.join("claude.cmd")));
        assert_eq!(find_in(&on_path(&[&app]), [native.clone()]), Some(native.join("claude.exe")));
        assert_eq!(find_in(&on_path(&[&app]), []), None);
    }

    #[test]
    fn the_endpoint_is_checked_on_claude_codes_way_out() {
        use std::io::{BufRead, BufReader};
        let proxy = std::net::TcpListener::bind("127.0.0.1:0").expect("proxy");
        let url = format!("http://{}", proxy.local_addr().expect("address"));
        // A proxy that hangs up: no answer, so Claude Code isn't asked.
        let asked = std::thread::spawn(move || {
            let (socket, _) = proxy.accept().expect("connection");
            let mut line = String::new();
            BufReader::new(socket).read_line(&mut line).expect("request");
            line
        });
        assert!(!endpoint_answers(Some(url)));
        assert!(asked.join().expect("proxy").starts_with("CONNECT platform.claude.com:443 "));
        // One that can't be used isn't left out either: that would check another way.
        assert!(!endpoint_answers(Some("http://".into())));
    }

    #[test]
    fn is_asked_for_the_login_the_card_reads_and_no_other() {
        let set = |config_dir: Option<&str>| {
            let command = auth_status("claude", config_dir.map(str::to_string));
            command
                .get_envs()
                .map(|(name, value)| (name.to_string_lossy().into_owned(), value.map(|v| v.to_string_lossy().into_owned())))
                .collect::<std::collections::HashMap<_, _>>()
        };
        // Set in Windows since this app started, so the command wouldn't inherit it.
        let env = set(Some(r"D:\claude-work"));
        assert_eq!(env["CLAUDE_CONFIG_DIR"].as_deref(), Some(r"D:\claude-work"));
        for name in OTHER_LOGINS {
            assert_eq!(env[name], None, "{name} is taken out");
        }
        assert!(!set(None).contains_key("CLAUDE_CONFIG_DIR"));
    }

    #[cfg(windows)]
    #[test]
    fn runs_the_npm_shim_and_never_ends_it() {
        let folder = Folder::new();
        let shim = |text: &str| folder.with("npm", "claude.cmd", text).join("claude.cmd").to_string_lossy().into_owned();
        let mut command = auth_status(&shim("@if \"%1 %2\"==\"auth status\" exit /b 0\r\n@exit /b 2\r\n"), None);
        assert!(run_to_its_end(&mut command, Duration::from_secs(20)).expect("run"));

        // Slower than the wait: the wait ends, the command goes on to its last line.
        let done = folder.0.join("done");
        let mut slow = auth_status(&shim(&format!("@ping -n 3 127.0.0.1 >nul\r\n@echo x>\"{}\"\r\n", done.display())), None);
        assert!(!run_to_its_end(&mut slow, Duration::from_millis(200)).expect("run"));
        assert!(!done.exists());
        let start = Instant::now();
        while !done.exists() && start.elapsed() < Duration::from_secs(20) {
            std::thread::sleep(Duration::from_millis(100));
        }
        assert!(done.exists());
    }
}
