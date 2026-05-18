/* TablePM Native Studio Container Entry (main.rs) */

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};

#[derive(Serialize, Deserialize, Clone)]
pub struct ProcessState {
    pub pid: u32,
    pub status: String,
}

#[derive(Serialize, Deserialize)]
pub struct SpawnArgs {
    pub command: String,
    pub args: Vec<String>,
    pub cwd: String,
}

#[tauri::command]
pub async fn spawn_ecosystem_process(
    app: AppHandle,
    args: SpawnArgs,
) -> Result<ProcessState, String> {
    println!("[TablePM Host] Spawning {} in CWD: {}", args.command, args.cwd);
    
    // Core subprocess spawning simulation:
    // 1. Verify capability whitelists.
    // 2. Spawn local execution process using standard process Commands.
    // 3. Setup a thread pool to read stdout/stderr NDJSON streams.
    
    let simulated_pid = 8472;
    
    // Emit dynamic telemetry back to UI store
    let _ = app.emit("process_status", ProcessState {
        pid: simulated_pid,
        status: "running".to_string(),
    });

    Ok(ProcessState {
        pid: simulated_pid,
        status: "running".to_string(),
    })
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![spawn_ecosystem_process])
        .run(tauri::generate_context!())
        .expect("error while running TablePM Studio application");
}
