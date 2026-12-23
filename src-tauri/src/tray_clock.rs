// Provider icons share the executable. Explorer records the original tooltip
// from TrayIconBuilder even when the live usage tooltip changes.
fn is_app_icon(path: &str, tooltip: &str, exe: &str) -> bool {
    let (path, exe) = (path.to_lowercase(), exe.to_lowercase());
    // Program Files is stored as a known-folder GUID: {6D809377-...}\OpenTokenUsage\opentokenusage.exe
    let same_exe = match path.split_once('}') {
        Some((guid, rest)) if guid.starts_with('{') => {
            rest.starts_with('\\') && exe.ends_with(rest)
        }
        _ => path == exe,
    };
    tooltip == "OpenTokenUsage" && same_exe
}

/// Read Explorer's choice directly so moving the icon in Windows stays effective.
/// `None`: Windows has no entry for the icon (Windows 10 keeps no such list).
#[tauri::command]
pub fn tray_clock_visibility(visible: Option<bool>) -> Result<Option<bool>, String> {
    let mut promoted = None;
    #[cfg(windows)]
    {
        use winreg::RegKey;
        use winreg::enums::{HKEY_CURRENT_USER, KEY_SET_VALUE};

        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        let settings = match RegKey::predef(HKEY_CURRENT_USER)
            .open_subkey(r"Control Panel\NotifyIconSettings")
        {
            Ok(settings) => settings,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(None),
            Err(e) => return Err(e.to_string()),
        };
        for name in settings.enum_keys().flatten() {
            let Ok(entry) = settings.open_subkey(&name) else {
                continue;
            };
            let path: String = entry.get_value("ExecutablePath").unwrap_or_default();
            let tooltip: String = entry.get_value("InitialTooltip").unwrap_or_default();
            if !is_app_icon(&path, &tooltip, &exe.to_string_lossy()) {
                continue;
            }
            if let Some(show) = visible {
                settings
                    .open_subkey_with_flags(&name, KEY_SET_VALUE)
                    .and_then(|key| key.set_value("IsPromoted", &u32::from(show)))
                    .map_err(|e| e.to_string())?;
            }
            // Without the value Windows hides the icon. Explorer can keep several entries for one exe
            // (its path in another letter case), so all of them are read and set.
            let shown = entry.get_value::<u32, _>("IsPromoted").unwrap_or(0) != 0;
            promoted = Some(promoted == Some(true) || shown);
        }
    }
    Ok(promoted)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_matches_the_current_installations_main_icon() {
        let exe = r"C:\Apps\opentokenusage.exe";
        assert!(is_app_icon(&exe.to_uppercase(), "OpenTokenUsage", exe));
        assert!(!is_app_icon(exe, "Codex", exe));
        assert!(!is_app_icon(exe, "", exe));
        assert!(!is_app_icon(
            r"C:\debug\opentokenusage.exe",
            "OpenTokenUsage",
            exe
        ));
    }

    #[test]
    fn matches_an_install_under_program_files() {
        let exe = r"C:\Program Files\OpenTokenUsage\opentokenusage.exe";
        let stored = |rest: &str| format!("{{6D809377-6AF0-444B-8957-A3773F02200E}}{rest}");
        assert!(is_app_icon(
            &stored(r"\OpenTokenUsage\opentokenusage.exe"),
            "OpenTokenUsage",
            exe
        ));
        assert!(!is_app_icon(
            &stored(r"\Other\opentokenusage.exe"),
            "OpenTokenUsage",
            exe
        ));
        assert!(!is_app_icon(&stored(""), "OpenTokenUsage", exe));
    }
}
