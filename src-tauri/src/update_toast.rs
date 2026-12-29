//! The "update is ready" toast and its buttons, which the notification plugin can't add. Clicks reach
//! only the app that showed it, so the next start takes a leftover one out of the notification center.

use tauri::AppHandle;

/// `title`, `install` and `learn_more` come translated from the panel.
#[tauri::command]
pub fn show_update_toast(
    app: AppHandle,
    version: String,
    title: String,
    install: String,
    learn_more: String,
) -> Result<(), String> {
    #[cfg(windows)]
    toast::show(&app, &version, &title, &install, &learn_more).map_err(|e| e.to_string())?;
    #[cfg(not(windows))]
    let _ = (app, version, title, install, learn_more);
    Ok(())
}

pub fn remove_leftover(app: &AppHandle) {
    #[cfg(windows)]
    if let Err(error) = toast::remove(&app.config().identifier) {
        log::debug!("update toast not removed: {error}");
    }
    #[cfg(not(windows))]
    let _ = app;
}

#[cfg(windows)]
mod toast {
    use std::sync::Mutex;
    use tauri::{AppHandle, Emitter};
    use windows::Data::Xml::Dom::{XmlDocument, XmlElement};
    use windows::Foundation::TypedEventHandler;
    use windows::UI::Notifications::{
        ToastActivatedEventArgs, ToastNotification, ToastNotificationManager,
    };
    use windows::core::{HSTRING, IInspectable, Interface, Result, h};

    const INSTALL: &str = "install";
    const RELEASE_URL: &str = "https://github.com/PowerUserZ/OpenTokenUsage/releases/tag/v";
    // Silent: the panel plays the sound picked in Settings. The second button is a link Windows opens.
    const TEMPLATE: &str = r#"<toast duration="long"><visual><binding template="ToastGeneric"><text/><text/></binding></visual><actions><action/><action activationType="protocol"/></actions><audio silent="true"/></toast>"#;

    /// Kept so its click handler lives as long as the toast can be clicked.
    static SHOWN: Mutex<Option<ToastNotification>> = Mutex::new(None);

    pub fn show(
        app: &AppHandle,
        version: &str,
        title: &str,
        install: &str,
        learn_more: &str,
    ) -> Result<()> {
        let body = format!("v{} → v{version}", app.package_info().version);
        let toast = ToastNotification::CreateToastNotification(&content(
            version, title, &body, install, learn_more,
        )?)?;
        toast.SetTag(h!("update"))?;
        toast.SetGroup(h!("update"))?;
        let handle = app.clone();
        toast.Activated(&TypedEventHandler::<ToastNotification, IInspectable>::new(
            move |_, args| {
                clicked(&handle, args.as_ref());
                Ok(())
            },
        ))?;
        let id = HSTRING::from(&app.config().identifier);
        ToastNotificationManager::CreateToastNotifierWithId(&id)?.Show(&toast)?;
        *SHOWN.lock().unwrap_or_else(|e| e.into_inner()) = Some(toast);
        Ok(())
    }

    pub fn remove(app_id: &str) -> Result<()> {
        ToastNotificationManager::History()?.RemoveGroupedTagWithId(
            h!("update"),
            h!("update"),
            &HSTRING::from(app_id),
        )
    }

    /// The panel opens for the toast itself and for the install, whose progress or error it shows.
    /// "Learn more" arrives here too, after Windows opened the link.
    fn clicked(app: &AppHandle, args: Option<&IInspectable>) {
        let argument = args
            .and_then(|args| args.cast::<ToastActivatedEventArgs>().ok())
            .and_then(|args| args.Arguments().ok())
            .unwrap_or_default();
        let install = argument == INSTALL;
        if !install && !argument.is_empty() {
            return;
        }
        let handle = app.clone();
        let _ = app.run_on_main_thread(move || crate::panel::show_panel(&handle));
        if install {
            let _ = app.emit("update:install", ());
        }
    }

    /// Filled in through the document, which escapes the texts.
    pub(super) fn content(
        version: &str,
        title: &str,
        body: &str,
        install: &str,
        learn_more: &str,
    ) -> Result<XmlDocument> {
        let xml = XmlDocument::new()?;
        xml.LoadXml(&HSTRING::from(TEMPLATE))?;
        let texts = xml.GetElementsByTagName(h!("text"))?;
        texts.Item(0)?.SetInnerText(&HSTRING::from(title))?;
        texts.Item(1)?.SetInnerText(&HSTRING::from(body))?;
        let actions = xml.GetElementsByTagName(h!("action"))?;
        let url = format!("{RELEASE_URL}{version}");
        for (index, text, argument) in [(0, install, INSTALL), (1, learn_more, url.as_str())] {
            let action: XmlElement = actions.Item(index)?.cast()?;
            action.SetAttribute(h!("content"), &HSTRING::from(text))?;
            action.SetAttribute(h!("arguments"), &HSTRING::from(argument))?;
        }
        Ok(xml)
    }
}

#[cfg(all(test, windows))]
mod tests {
    #[test]
    fn fills_in_the_buttons_and_escapes_the_texts() {
        let xml = super::toast::content("1.2.3", "A & <b>", "v1 → v2", "Update \"now\"", "More")
            .and_then(|xml| xml.GetXml())
            .unwrap()
            .to_string();
        assert!(
            xml.contains("<text>A &amp; &lt;b&gt;</text><text>v1 → v2</text>"),
            "{xml}"
        );
        assert!(
            xml.contains(r#"content="Update &quot;now&quot;" arguments="install""#),
            "{xml}"
        );
        assert!(
            xml.contains(r#"activationType="protocol" content="More" arguments="https://github.com/PowerUserZ/OpenTokenUsage/releases/tag/v1.2.3""#),
            "{xml}"
        );
    }
}
