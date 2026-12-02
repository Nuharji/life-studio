// Hide the console window in release builds on Windows.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

//! Life Studio on the computer: `--mcp` answers as an MCP server (stdin/stdout), otherwise the window opens (lib.rs).

fn main() {
    if life_studio_lib::mcp::wanted() { return life_studio_lib::mcp_tools::run(); }
    life_studio_lib::run()
}
