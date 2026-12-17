# RC.1 performance review

Run `node scripts/measure-rc.mjs dev` on 8157 and `node scripts/measure-rc.mjs portable` on 8159. Timings below are in milliseconds on the Windows 11 validation host. These are local observations, including automation overhead and two animation frames. The screens use Chromium at 1440 × 900. The synthetic cases have one populated class with two phases per lesson. The sample has two populated classes, 16 lessons each and 1,230 phase records. Class switching in the synthetic data alternates between a populated and empty class.

Students and Lessons time application startup from browser reload to usable content. Cold report openings are timed separately after each reload with browser network caching disabled, six times per screen. Vite module prebundling and OS file caches can still be warm. Repeated opens use an already running page with browser caching enabled. P95 uses nearest rank, so for six opens it equals the maximum. Browser read, write and serialization are in-page samples. The separate validation microbenchmark uses the same production validator loaded into Node via Vite, without adding a debug endpoint to the package. Stack and Next include the actual browser save and verification flow.

The table records the initial extracted production trial. Its static responses used no-store. The final launcher revalidates static assets to support real history restoration. Final ZIP measurements and ten actual CMD-to-health startup times are recorded separately in the delivery evidence. The trial took 171–357 ms to start the server. These times exclude opening a user browser.

Development 30-student first Progress P95 was 1,139 ms versus 1,050 ms in M4. The extracted build measured 383 ms for this case. The 30-student trial Stack P95 was 53.5 ms versus M4's 56.8 ms. Next was 49.8 ms versus 34.6 ms. At 100 students the trial level and Next P95 rose to 228.6 and 101.1 ms versus 156.6 and 67.7 ms. One warm 100-student Progress operation exceeded one second. Some runs overlapped other browser work. Timing variability and synchronous snapshot cost at high volume merit observation. There was no relaxation of storage checks or large storage rewrite.

## Development · 30 students, 20 lessons, 1200 assessments

| Operation     |   n |  Mean |   P50 |    P95 | Maximum |
| ------------- | --: | ----: | ----: | -----: | ------: |
| validate      |  20 |   9.6 |   6.8 |   18.2 |    35.2 |
| serialize     |  20 |   3.3 |   3.1 |    4.7 |     5.9 |
| write         |  20 |   2.1 |   2.1 |    2.9 |     4.1 |
| read          |  20 |   0.2 |   0.2 |    0.3 |     0.3 |
| students      |   6 | 685.3 | 614.6 | 1014.2 |  1014.2 |
| progressCold  |   6 | 700.3 | 575.8 | 1139.3 |  1139.3 |
| lessons       |   6 | 578.6 | 530.6 |    889 |     889 |
| analyticsCold |   6 | 133.8 | 117.1 |  183.3 |   183.3 |
| quickOpen     |  20 |  79.2 |  72.3 |   95.7 |   125.1 |
| stack         |  20 |  48.3 |  48.2 |   49.3 |    66.1 |
| next          |  20 |  35.5 |  33.2 |   49.1 |    62.8 |
| classSwitch   |  20 |  43.6 |  48.4 |   51.2 |    66.4 |
| term          |  20 |  41.9 |  38.7 |   50.8 |    50.9 |
| date          |  20 |  43.6 |  49.2 |   50.7 |    57.5 |
| render        |  20 |    88 |  87.8 |   89.3 |    90.5 |
| progressWarm  |  20 | 104.8 | 103.2 |  129.2 |   136.3 |
| analyticsWarm |  20 |  84.9 |  83.3 |   99.8 |    99.8 |

Post-GC heap before the warm loop and after 10 and 20 cycles in bytes was 14579576, 14813192, 14895580.

## Development · 100 students, 40 lessons, 8000 assessments

| Operation     |   n |  Mean |   P50 |    P95 | Maximum |
| ------------- | --: | ----: | ----: | -----: | ------: |
| validate      |  20 |  15.2 |  12.7 |     21 |    22.2 |
| serialize     |  20 |  19.2 |  18.4 |   23.8 |    27.6 |
| write         |  20 |  25.3 |  25.8 |   29.9 |    31.4 |
| read          |  20 |   1.2 |   1.3 |    1.6 |     1.9 |
| students      |   6 | 802.8 | 716.6 |  958.1 |   958.1 |
| progressCold  |   6 | 507.8 | 416.4 | 1000.6 |  1000.6 |
| lessons       |   6 | 768.3 | 732.3 |  898.6 |   898.6 |
| analyticsCold |   6 | 163.7 |   166 |  183.8 |   183.8 |
| quickOpen     |  20 | 151.8 | 151.8 |  191.1 |   197.9 |
| stack         |  20 | 197.3 | 182.6 |  267.4 |   280.1 |
| next          |  20 |  80.5 |  66.9 |  116.6 |   132.1 |
| classSwitch   |  20 | 173.5 | 116.4 |  365.4 |     846 |
| term          |  20 |  83.8 |    68 |  117.6 |   133.1 |
| date          |  20 |  70.4 |  66.7 |   98.7 |   175.3 |
| render        |  20 | 137.5 | 127.5 |    183 |   194.6 |
| progressWarm  |  20 | 140.2 | 140.2 |  162.6 |   172.2 |
| analyticsWarm |  20 | 125.9 | 117.4 |    150 |   151.3 |

Post-GC heap before the warm loop and after 10 and 20 cycles in bytes was 17568868, 17811112, 17902356.

## Development · 40 students, 32 lessons, 1230 assessments

| Operation     |   n |  Mean |   P50 |    P95 | Maximum |
| ------------- | --: | ----: | ----: | -----: | ------: |
| validate      |  20 |   3.3 |   2.6 |    4.8 |    12.9 |
| serialize     |  20 |     3 |   2.9 |    3.5 |     4.3 |
| write         |  20 |   1.9 |   1.6 |    2.3 |       3 |
| read          |  20 |   0.2 |   0.2 |    0.3 |     0.3 |
| students      |   6 | 586.8 | 531.7 |  770.3 |   770.3 |
| progressCold  |   6 | 827.7 |   400 | 2467.7 |  2467.7 |
| lessons       |   6 | 626.6 | 570.2 |  979.7 |   979.7 |
| analyticsCold |   6 | 130.7 | 116.6 |  185.6 |   185.6 |
| quickOpen     |  20 |  76.2 |  75.9 |     93 |    94.7 |
| stack         |  20 |  47.6 |  47.1 |   48.2 |    63.4 |
| next          |  20 |  34.6 |  33.2 |   43.1 |    48.7 |
| classSwitch   |  20 |  49.6 |  50.2 |   59.7 |    73.6 |
| term          |  20 |  50.2 |  49.9 |   51.1 |    54.5 |
| date          |  20 |  40.5 |  33.6 |   50.7 |    59.1 |
| render        |  20 |  87.5 |  88.4 |   90.5 |    90.5 |
| progressWarm  |  20 | 116.3 | 120.8 |  125.9 |   126.4 |
| analyticsWarm |  20 |  83.3 |  82.9 |   84.5 |    99.9 |

Post-GC heap before the warm loop and after 10 and 20 cycles in bytes was 14413336, 14668936, 14719472.

## Portable · 30 students, 20 lessons, 1200 assessments

| Operation     |   n |  Mean |   P50 |   P95 | Maximum |
| ------------- | --: | ----: | ----: | ----: | ------: |
| validate      |  20 |   6.6 |   5.9 |  10.8 |    10.9 |
| serialize     |  20 |   2.1 |     2 |   3.2 |     3.3 |
| write         |  20 |   1.8 |   1.5 |   2.9 |     2.9 |
| read          |  20 |   0.2 |   0.2 |   0.2 |     0.3 |
| students      |   6 | 244.4 |   232 | 308.3 |   308.3 |
| progressCold  |   6 | 213.4 | 198.7 | 382.9 |   382.9 |
| lessons       |   6 | 264.4 | 264.2 | 314.3 |   314.3 |
| analyticsCold |   6 | 144.6 | 149.3 | 167.1 |   167.1 |
| quickOpen     |  20 |  92.5 |  93.8 | 110.4 |   139.9 |
| stack         |  20 |  48.7 |  47.5 |  53.5 |    66.2 |
| next          |  20 |  36.5 |  33.8 |  49.8 |    49.9 |
| classSwitch   |  20 |  44.4 |    39 |    66 |    67.1 |
| term          |  20 |  68.2 |  65.7 |  99.7 |    99.8 |
| date          |  20 |  44.8 |  49.6 |    62 |    66.5 |
| render        |  20 |  90.5 |  88.2 | 104.2 |   119.9 |
| progressWarm  |  20 | 108.9 | 105.9 | 123.2 |   124.2 |
| analyticsWarm |  20 |  85.1 |  83.1 |  99.3 |   100.3 |

Post-GC heap before the warm loop and after 10 and 20 cycles in bytes was 8729496, 8899892, 8966068.

## Portable · 100 students, 40 lessons, 8000 assessments

| Operation     |   n |  Mean |   P50 |   P95 | Maximum |
| ------------- | --: | ----: | ----: | ----: | ------: |
| validate      |  20 |  13.7 |  12.3 |  18.8 |      27 |
| serialize     |  20 |  21.6 |  18.8 |  28.6 |    29.2 |
| write         |  20 |  24.7 |  24.6 |  28.8 |    30.1 |
| read          |  20 |   1.1 |   1.1 |   1.7 |     1.9 |
| students      |   6 | 494.7 | 465.5 | 563.4 |   563.4 |
| progressCold  |   6 | 194.3 | 166.5 | 283.1 |   283.1 |
| lessons       |   6 | 470.4 | 447.1 |   581 |     581 |
| analyticsCold |   6 |   150 | 149.8 | 167.5 |   167.5 |
| quickOpen     |  20 | 116.4 | 109.9 | 126.1 |   181.8 |
| stack         |  20 | 183.5 |   166 | 228.6 |   248.5 |
| next          |  20 |  74.9 |  66.7 | 101.1 |   114.9 |
| classSwitch   |  20 |  60.1 |    47 |  99.3 |   120.6 |
| term          |  20 |  80.7 |  67.4 | 117.6 |   133.1 |
| date          |  20 |  54.6 |  50.3 |  66.9 |    67.1 |
| render        |  20 | 108.4 | 110.7 | 122.7 |   125.3 |
| progressWarm  |  20 |   208 |   153 | 283.2 |  1087.4 |
| analyticsWarm |  20 | 172.7 | 150.1 | 287.9 |   381.3 |

Post-GC heap before the warm loop and after 10 and 20 cycles in bytes was 11595504, 11816028, 11886956.

## Portable · 40 students, 32 lessons, 1230 assessments

| Operation     |   n |  Mean |   P50 |   P95 | Maximum |
| ------------- | --: | ----: | ----: | ----: | ------: |
| validate      |  20 |   6.9 |   6.5 |     9 |    13.1 |
| serialize     |  20 |   3.8 |   3.6 |   4.7 |     6.1 |
| write         |  20 |   2.5 |   2.3 |   3.3 |     3.6 |
| read          |  20 |   0.3 |   0.3 |   0.4 |     0.4 |
| students      |   6 | 237.2 | 199.2 | 368.1 |   368.1 |
| progressCold  |   6 | 208.7 | 169.3 |   383 |     383 |
| lessons       |   6 | 261.1 | 248.1 | 329.4 |   329.4 |
| analyticsCold |   6 | 113.7 |   100 | 150.5 |   150.5 |
| quickOpen     |  20 | 161.4 | 117.2 | 258.8 |   704.3 |
| stack         |  20 |  68.8 |  62.5 |  94.7 |   146.2 |
| next          |  20 |  57.9 |    50 |  85.4 |     115 |
| classSwitch   |  20 | 176.1 | 146.3 |   386 |   410.5 |
| term          |  20 | 123.4 |  88.6 | 260.1 |   489.3 |
| date          |  20 |  76.9 |  67.3 | 127.9 |   140.7 |
| render        |  20 | 174.1 | 157.8 | 286.6 |   331.2 |
| progressWarm  |  20 | 157.2 | 132.6 | 357.7 |   381.6 |
| analyticsWarm |  20 | 129.1 | 117.4 | 166.1 |   267.3 |

Post-GC heap before the warm loop and after 10 and 20 cycles in bytes was 8634248, 8843180, 8894660.
