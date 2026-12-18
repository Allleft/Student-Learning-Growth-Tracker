# Stacker RC.2 for macOS

## M2 · macOS 15.6.1 验收步骤

1. 把原始 ZIP 保存到本机。在 Finder 双击 ZIP，完整解压到带空格和中文的文件夹。Safari 若已经解压，直接使用解压出的文件夹。
2. 双击 **Start Stacker.command**。仅对确认可信且提示开发者无法验证的具体项目，可在“系统设置 → 隐私与安全性”选择“仍要打开”，然后重试。若系统提示有害、文件损坏或学校策略限制，请停止并联系 IT。不要关闭安全保护。
3. 默认浏览器应打开 <http://127.0.0.1:8159>。出现 Stacker is ready 后关闭终端，刷新浏览器并再次双击 Start，确认能继续使用。
4. 选 **Explore sample data → Load full-year sample data**。检查三个班人数 30、28、27。检查 Emily Chen 的 Animals，课堂 2/3/2，课后 3/4/2。Progress → All Terms 显示 32 课。打开 Analytics，再在 5A 第 32 课查看 12 人未完成队列。
5. 仅在全年样本写一条测试备注。看到 Saved on this device 后刷新，确认备注保留。选择 Return to my records 核对正常工作区。用同一文件夹的 **Stop Stacker.command** 停止，确认刷新后无法连接。
6. 移动整个文件夹，再次启动。在同一浏览器配置进入全年样本确认备注仍在。删除测试备注并停止服务。若已有演示编辑，请勿重置样本。

## Release engineering

The accepted application is commit `26b8d3777bbcc5832577b34a116bcc76c92ab09a`. No changes to its UI, fixtures, analytics, storage or schema are required. The packager verifies the original teacher ZIP by SHA256, copies its client assets, images and notices, and adds the Mac guides, signed runtime files and local server. The package itself and its shell scripts have no Apple Developer ID signature or notarisation.

Use Python 3.10+ and Git on the build machine. Place the original `Stacker_Windows_1.0.0-rc.2.zip` beside the repository. From the [official Node v24.13.1 distribution](https://nodejs.org/dist/v24.13.1/) put `SHASUMS256.txt` and both `node-v24.13.1-darwin-{arm64,x64}.tar.gz` archives in `.local/mac/inputs`. Use a new output directory.

```powershell
py -X utf8 scripts/package-macos.py --out ..
node scripts/check-macos-client.mjs "../Stacker_Windows_1.0.0-rc.2_Verified/Stacker_Windows_1.0.0-rc.2" "../Stacker_macOS_1.0.0-rc.2_Verified/Stacker_macOS_1.0.0-rc.2"
```

The second command uses the project's installed Playwright and Chromium for isolated request replay. It checks both clients against their manifests, compares bytes, loads the fixed fixture, verifies its digest, edits a sample, reloads, opens reports, checks normal storage and reads both local guides. No requests reach an existing service on 8159.

The [Node support matrix](https://github.com/nodejs/node/blob/v24.13.1/BUILDING.md) and both Mach-O deployment targets specify macOS 13.5. The launcher checks Apple Silicon capability before uname. The HTTP origin stays fixed. A detached server verifies its own health before notifying the launcher to call open. Stop compares the identity from a private per-user Unix socket with HTTP health. The identity incorporates the folder device, inode, version and commit. Only the process holding the HTTP port may clear a stale socket. There is no PID file or process-list termination.

The branch CI jobs use macOS 15 Apple Silicon and Intel. They download and check official archives, use ditto to extract a validation build, check codesign, shell and modes, run the lifecycle checks and run the annual Playwright suite on a fresh client build. These temporary builds omit teaching guides and never leave the runner. Compare the recorded executable, application and snapshot hashes with the local delivery. The final local archive has its own independent ZIP and browser checks.

**NOT VERIFIED** on a teacher desktop: Finder and Archive Utility interaction, the visible default browser window, download quarantine and Gatekeeper decisions, a managed school profile, and macOS 15.6.1 on the user's physical M2. See [Apple's guidance](https://support.apple.com/en-au/102445).
