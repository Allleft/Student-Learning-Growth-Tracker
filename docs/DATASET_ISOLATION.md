# Workspace isolation and capacity

On the Windows origin `http://127.0.0.1:8159` choose **Explore sample data** and then **Load full-year sample data**. The earlier sample remains available. Use **Return to my records** to leave. Only the annual sample has the combination `?dataset=sample&year=2026`.

| Workspace        | V4 localStorage key              | UTF-8 bytes | UTF-16 units |
| ---------------- | -------------------------------- | ----------: | -----------: |
| Normal fixture   | `stacker.data.v4`                |       39399 |        39399 |
| Earlier sample   | `sample.stacker.data.v4`         |      326833 |       321759 |
| Annual fixture   | `sample.2026.v1.stacker.data.v4` |     1672357 |      1624843 |
| Simulated backup | `stacker.backup.pre-v4`          |       39399 |        39399 |

The capacity test uses a fresh Chromium profile with a copy of the normal fixture as a backup-sized occupant. These measurements describe test data only. The test never opens a teacher's browser profile. Same-origin storage remains shared. Other browser profiles, origins and private sessions can behave differently.

The repository adapter scopes all storage operations by workspace including backup keys and session navigation. Existing V4 snapshots persist on reload and relaunch. The seed initializes an empty annual space and can be restored explicitly after confirmation. No delta format or schema upgrade is involved.

In the isolation test normal and earlier sample notes survive editing, reloading, cancelling reset and confirming annual reset. Original normal, backup and earlier sample values compare byte for byte and the restored annual hash matches the generator.

A separate capacity test alternates valid JSON with and without trailing whitespace. All 20 writes read back exactly. An additional probe key held 3,217,383 ASCII characters and failed at 3,217,384. At the limit an attempted edit showed the save failure and retained the previous stored value. Removing only the synthetic probe and choosing Retry persisted the pending change. Keep original records and backups when troubleshooting. Avoid closing a tab with pending work. Measurements do not guarantee room in a heavily used profile.
