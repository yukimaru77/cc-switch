use serde_json::Value;
use std::path::PathBuf;

fn state_dir() -> PathBuf {
    crate::config::get_home_dir()
        .join(".agents")
        .join("state")
        .join("ccswitch-drift")
}

fn checker_script() -> PathBuf {
    crate::config::get_home_dir()
        .join(".agents")
        .join("bin")
        .join("ccswitch-drift-check.py")
}

fn find_python() -> Option<PathBuf> {
    let candidates = [
        "/opt/homebrew/bin/python3.12",
        "/opt/homebrew/bin/python3.14",
        "/usr/local/bin/python3.12",
        "/usr/bin/python3",
    ];
    candidates
        .iter()
        .map(PathBuf::from)
        .find(|p| p.exists())
}

fn empty_report() -> Value {
    serde_json::json!({ "digest": null, "findings": [] })
}

/// Read the last drift report written by the external watcher (or by run_drift_check).
#[tauri::command]
pub async fn get_drift_report() -> Result<Value, String> {
    let path = state_dir().join("drift-report.json");
    if !path.exists() {
        return Ok(empty_report());
    }
    let text = std::fs::read_to_string(&path).map_err(|e| format!("read {path:?}: {e}"))?;
    serde_json::from_str(&text).map_err(|e| format!("parse {path:?}: {e}"))
}

/// Run the drift checker now (optionally with --fix) and refresh the stored report.
#[tauri::command]
pub async fn run_drift_check(fix: bool) -> Result<Value, String> {
    tokio::task::spawn_blocking(move || {
        let script = checker_script();
        if !script.exists() {
            return Err(format!("drift checker not found: {script:?}"));
        }
        let python = find_python().ok_or_else(|| "python3 not found".to_string())?;
        let mut cmd = std::process::Command::new(python);
        cmd.arg(&script).arg("--json");
        if fix {
            cmd.arg("--fix");
        }
        let output = cmd
            .output()
            .map_err(|e| format!("failed to run drift checker: {e}"))?;
        let stdout = String::from_utf8_lossy(&output.stdout);
        // with --fix the script prints "FIXED: ..." lines before the JSON object
        let json_start = stdout
            .find('{')
            .ok_or_else(|| format!("no JSON in checker output: {}", stdout.trim()))?;
        let mut report: Value = serde_json::from_str(&stdout[json_start..])
            .map_err(|e| format!("parse checker output: {e}"))?;
        let fixed: Vec<String> = stdout[..json_start]
            .lines()
            .filter(|l| l.starts_with("FIXED:"))
            .map(|l| l.trim_start_matches("FIXED:").trim().to_string())
            .collect();
        if let Value::Object(ref mut map) = report {
            map.insert("fixed".into(), serde_json::json!(fixed));
        }
        let dir = state_dir();
        std::fs::create_dir_all(&dir).map_err(|e| format!("create {dir:?}: {e}"))?;
        std::fs::write(
            dir.join("drift-report.json"),
            serde_json::to_string_pretty(&report).unwrap_or_default(),
        )
        .map_err(|e| format!("write report: {e}"))?;
        Ok(report)
    })
    .await
    .map_err(|e| format!("drift task join error: {e}"))?
}
