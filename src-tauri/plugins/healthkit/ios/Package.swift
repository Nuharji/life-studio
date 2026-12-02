// swift-tools-version:5.7

import PackageDescription

let package = Package(
  name: "tauri-plugin-healthkit",
  platforms: [
    .macOS(.v10_13),
    .iOS(.v16),
  ],
  products: [
    .library(
      name: "tauri-plugin-healthkit",
      type: .static,
      targets: ["tauri-plugin-healthkit"])
  ],
  dependencies: [
    .package(name: "Tauri", path: "../.tauri/tauri-api")
  ],
  targets: [
    .target(
      name: "tauri-plugin-healthkit",
      dependencies: [
        .byName(name: "Tauri")
      ],
      path: "Sources",
      linkerSettings: [.linkedFramework("HealthKit")])
  ]
)
