# Stack verification · M1-R1

This supersedes the earlier 23-unit/component, 15-browser report, which is preserved in baseline evidence.

| Category  | Previous | Current | Passed | Failed | Skipped | Seconds |
| --------- | -------- | ------- | ------ | ------ | ------- | ------- |
| Unit      | 19       | 33      | 33     | 0      | 0       | 0.170   |
| Component | 4        | 6       | 6      | 0      | 0       | 0.140   |
| Browser   | 15       | 25      | 25     | 0      | 0       | 46.90   |

| Viewport  | Tier height | Stack top Y             | Bottom tier Y           | Heading bottom Y         | All tiers / titles | Overflow | Scroll for core | Result |
| --------- | ----------- | ----------------------- | ----------------------- | ------------------------ | ------------------ | -------- | --------------- | ------ |
| 1920×1080 | 68px        | 557.5 / 557.5 / 557.5   | 929.5 / 929.5 / 929.5   | 977.5 / 977.5 / 977.5    | Yes / Yes          | No       | No              | PASS   |
| 1440×900  | 52px        | 520.5 / 520.5 / 520.5   | 812.5 / 812.5 / 812.5   | 860.5 / 860.5 / 860.5    | Yes / Yes          | No       | No              | PASS   |
| 1366×768  | 48px        | 417.6 / 417.6 / 417.6   | 681.6 / 681.6 / 681.6   | 723.6 / 723.6 / 723.6    | Yes / Yes          | No       | No              | PASS   |
| 1280×800  | 48px        | 417.6 / 417.6 / 417.6   | 681.6 / 681.6 / 681.6   | 723.6 / 723.6 / 723.6    | Yes / Yes          | No       | No              | PASS   |
| 1180×820  | 48px        | 417.6 / 417.6 / 417.6   | 681.6 / 681.6 / 681.6   | 723.6 / 723.6 / 723.6    | Yes / Yes          | No       | No              | PASS   |
| 1024×768  | 48px        | 417.6 / 417.6 / 417.6   | 681.6 / 681.6 / 681.6   | 723.6 / 723.6 / 723.6    | Yes / Yes          | No       | No              | PASS   |
| 390×844   | 60px        | 660.6 / 1110.1 / 1559.6 | 992.6 / 1442.1 / 1891.6 | 1042.1 / 1491.6 / 1941.1 | No / No            | No       | Yes             | PASS   |

See [complete test results](M1_TEST_REPORT.md), [UI review](UI_REVIEW.md), [data integrity](DATA_INTEGRITY_REVIEW.md), and [dependency audit](DEPENDENCY_AUDIT.md).
