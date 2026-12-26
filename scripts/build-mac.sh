#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
app="Ink Design Skills.app"
out="$app/Contents"
res="$out/Resources"
mkdir -p "$res/workbench/assets" "$out/MacOS"
cp mac/Info.plist "$out/Info.plist"
cp index.html style.css app.js ink-motion.js cloud.js drawing.js workflow.js browser-ai.js art.js scenarios.js trials.js rules.js models.js prototype.js studio.js render-service.js frames.js sheets.js THIRD-PARTY.txt engine.js ink-design-review.zip review-server.js providers.js "$res/workbench/"
cp assets/mark.svg assets/wordmark.svg assets/favicon.svg assets/ink-review.webp assets/ink-objects.webp assets/ink-book.webp assets/ink-upload.webp "$res/workbench/assets/"
if [ ! -f "$out/MacOS/InkDesignSkills" ] || [ mac/main.swift -nt "$out/MacOS/InkDesignSkills" ]; then
 swiftc -swift-version 5 -target arm64-apple-macos14.0 -O mac/main.swift -o "$out/MacOS/InkDesignSkills"
fi
if [ -f mac/Ink.icns ]; then cp mac/Ink.icns "$res"; fi
codesign --force --sign - "$app"
codesign --verify --deep --strict "$app"
