# Integrated verification

The original inventory was 155 unit, 23 component and 104 browser tests. One new Vitest case exercises reset baseline changes, old key cleanup and backup retention. The existing V2 case now verifies retained backup bytes and retirement of the old active key. The initial clean run passed 156 unit, 23 component and 104 browser cases. There were no skips or flakes. The six journeys and the packaging probes are separate release checks. Screenshots and timing samples are not counted as automated tests.

## Portable journeys

Each journey uses a fresh temporary Chromium profile. Page traffic is allowed only to the fixed origin. Failure assertions stop the script. Evidence retains the actual observed data.

| Journey | What was exercised and checked                                                                                                                                                                                                                         |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A       | Emily, Animals, 2/3/2 and 3/4/2, Compare, multilingual reflection and notes, actual count 17, edited Independence, reload, latest card and independent class count                                                                                     |
| B       | New student and lesson, two phases, notes, Compare, Progress and class, renames, both archive and restore flows, close and relaunch browser, stable IDs and identical records                                                                          |
| C       | Two 30-student queues with keys and pointer, cancel and confirm a count conflict, Skip, Previous, Next incomplete, 60 distinct expected triples and matching notes, completion, absence, 29 classroom and 30 after-class contributors, individual view |
| D       | Debounced changes across phase and reload, simulated quota failure, pending warning and retry, second read-only tab, isolated renderer crash and reacquisition of editing with saved records intact                                                    |
| E       | Sample chart to the first After Class lesson and back, All Terms retained, matched list to Compare, timeline, Analytics to member Progress, back and identical sample bytes                                                                            |
| F       | Normal note, sample edit, sample student and lesson creation, scoped reset and browser restart with identical normal data                                                                                                                              |

The existing suite complements D with composition events, stale forms, old confirmations, failed count decisions, detached drafts, migrations, saved changes from other tabs and actual BFCache probes. A crash can lose unsaved in-memory work. The crash check covers saved data and lock release.

## Resolved validation findings

A scripted Enter initially activated the focused Additional details summary. The journey now moves focus back to the recording area before pressing Enter. On this Windows host recursive Node directory copying in the negative-test setup exited abnormally. The harness copies each test file individually. A favicon request initially raised a console 404 and now receives an empty successful response. A no-store header prevented BFCache for the packaged app. Static responses now revalidate, with the health response kept out of caches. The dedicated CDP probe observed trusted persisted restoration after a cross-tab edit on all three installed browsers.
