# Changelog

## [0.10.0](https://github.com/codeonym-oss/flow-reel/compare/v0.9.1...v0.10.0) (2026-12-23)


### Features

* the studio is redesigned, with search, filters and pages for notes, checks and activity ([#332](https://github.com/codeonym-oss/flow-reel/issues/332)) ([#334](https://github.com/codeonym-oss/flow-reel/issues/334)) ([5382855](https://github.com/codeonym-oss/flow-reel/commit/5382855b318ef924dad8563ac4cde1f3d04e94ce))

## [0.9.1](https://github.com/codeonym-oss/flow-reel/compare/v0.9.0...v0.9.1) (2026-12-08)


### Bug Fixes

* the loading wait before a step ignores prefetches ([#329](https://github.com/codeonym-oss/flow-reel/issues/329)) ([6d96d73](https://github.com/codeonym-oss/flow-reel/commit/6d96d73e1720ea178db1c3f113443eb48039ce81))

## [0.9.0](https://github.com/codeonym-oss/flow-reel/compare/v0.8.1...v0.9.0) (2026-12-08)


### Features

* diagram and steps cards build beat by beat ([#324](https://github.com/codeonym-oss/flow-reel/issues/324)) ([#328](https://github.com/codeonym-oss/flow-reel/issues/328)) ([5817a29](https://github.com/codeonym-oss/flow-reel/commit/5817a2982aa1fbf83f7bcdb11ccdc98fc4b87af0))


### Bug Fixes

* the composer's browser never offers to save a password ([#326](https://github.com/codeonym-oss/flow-reel/issues/326)) ([0bc8590](https://github.com/codeonym-oss/flow-reel/commit/0bc8590cbfbac3bc8fbc022c783634ca91af9cd3)), closes [#325](https://github.com/codeonym-oss/flow-reel/issues/325)

## [0.8.1](https://github.com/codeonym-oss/flow-reel/compare/v0.8.0...v0.8.1) (2026-12-03)


### Bug Fixes

* a long recording cut into many pieces renders in about the memory of an uncut one ([1de98e6](https://github.com/codeonym-oss/flow-reel/commit/1de98e67387f0085eee0f16e634f12697112c806))
* renders of many pieces fit in memory, and polling apps don't stall each step ([09a9a33](https://github.com/codeonym-oss/flow-reel/commit/09a9a3332f70b6476e0b3d8bf64ec2b1feff7b00))
* the wait before a step no longer waits on an app that polls ([373bad8](https://github.com/codeonym-oss/flow-reel/commit/373bad85a67b63f3986939c57fe47bf7d1bd7afa))

## [0.8.0](https://github.com/codeonym-oss/flow-reel/compare/v0.7.0...v0.8.0) (2026-12-02)


### Features

* a check, a script's steps in the app with no voice or video ([#174](https://github.com/codeonym-oss/flow-reel/issues/174)) ([5e6bde4](https://github.com/codeonym-oss/flow-reel/commit/5e6bde4d99de262edd1d986751ffc9f34e52e38c))
* a cloud voice is called by the run, and no container holds a key ([#196](https://github.com/codeonym-oss/flow-reel/issues/196)) ([#200](https://github.com/codeonym-oss/flow-reel/issues/200)) ([660fcec](https://github.com/codeonym-oss/flow-reel/commit/660fcecaafa825c52dad22a358aab51ce548111f))
* a cloud voice sends a saved key, and only to the server it was saved for ([#208](https://github.com/codeonym-oss/flow-reel/issues/208)) ([#215](https://github.com/codeonym-oss/flow-reel/issues/215)) ([11423da](https://github.com/codeonym-oss/flow-reel/commit/11423da5d1fafcc504216c34abcdadc6bf264e40))
* a compose in five phases, in the data folder instead of the project ([#115](https://github.com/codeonym-oss/flow-reel/issues/115)) ([#124](https://github.com/codeonym-oss/flow-reel/issues/124)) ([ed46cf5](https://github.com/codeonym-oss/flow-reel/commit/ed46cf53910edcde1c29e6f34e2f46cec0717a75))
* a failed run's page says what went wrong first ([#165](https://github.com/codeonym-oss/flow-reel/issues/165)) ([290a7c8](https://github.com/codeonym-oss/flow-reel/commit/290a7c875241828d97402c7f3385946f205c9fb6))
* a failed step comes with a fix to try ([#179](https://github.com/codeonym-oss/flow-reel/issues/179)) ([85fa332](https://github.com/codeonym-oss/flow-reel/commit/85fa3323b694b5f0891e4748cba72f72674db307))
* a failed step keeps what the app showed ([#178](https://github.com/codeonym-oss/flow-reel/issues/178)) ([28408eb](https://github.com/codeonym-oss/flow-reel/commit/28408ebd950121dec12c513152a748a80f1aa5f5))
* a formula card draws TeX with KaTeX, offline, one formula after another ([#265](https://github.com/codeonym-oss/flow-reel/issues/265)) ([#267](https://github.com/codeonym-oss/flow-reel/issues/267)) ([fc4742d](https://github.com/codeonym-oss/flow-reel/commit/fc4742d31be5dd53b574015342436d8d9ae1c750))
* a GIF of a reel for a pull request, made by a run in the composer image ([#192](https://github.com/codeonym-oss/flow-reel/issues/192)) ([c51f089](https://github.com/codeonym-oss/flow-reel/commit/c51f089dc374094c1127ca0cb442960a1fd03da5))
* a global configuration sets every workspace's defaults, and flow-reel config shows and changes it ([#206](https://github.com/codeonym-oss/flow-reel/issues/206)) ([#212](https://github.com/codeonym-oss/flow-reel/issues/212)) ([3221973](https://github.com/codeonym-oss/flow-reel/commit/32219735209040cfc7f501948f381e5d993f52a8))
* a hold while recording stops the capture, and the reel leaves it out ([#222](https://github.com/codeonym-oss/flow-reel/issues/222)) ([#230](https://github.com/codeonym-oss/flow-reel/issues/230)) ([707930d](https://github.com/codeonym-oss/flow-reel/commit/707930d30c5f3a79d9f8b7575da3065aa8f770a9))
* a press shows the keys it presses at the bottom of the screen ([#284](https://github.com/codeonym-oss/flow-reel/issues/284)) ([#285](https://github.com/codeonym-oss/flow-reel/issues/285)) ([ddd0c66](https://github.com/codeonym-oss/flow-reel/commit/ddd0c6601b027a6b28bc0ccda8a79d015986e2f2))
* a reel is current, or its app changed, from its checks ([#175](https://github.com/codeonym-oss/flow-reel/issues/175)) ([0f84e6d](https://github.com/codeonym-oss/flow-reel/commit/0f84e6d432271dcccb0ee839b09e5ccbb49e9552))
* a reel's page with its script and files ([#162](https://github.com/codeonym-oss/flow-reel/issues/162)) ([655b717](https://github.com/codeonym-oss/flow-reel/commit/655b7175c97b4fe26964ff32dd4f95a3d4b392d1))
* a reel's Share tab, and its Markdown for the docs ([#186](https://github.com/codeonym-oss/flow-reel/issues/186)) ([#191](https://github.com/codeonym-oss/flow-reel/issues/191)) ([32ca6db](https://github.com/codeonym-oss/flow-reel/commit/32ca6dbcba7f9b9fdc3cab9905b29aac7d03981b))
* a reel's versions, and what changed between two ([#189](https://github.com/codeonym-oss/flow-reel/issues/189)) ([96c28bb](https://github.com/codeonym-oss/flow-reel/commit/96c28bbd0e2086e4c7eeadab085df44828e33460))
* a script asks a person to do something, and the run waits for them ([#224](https://github.com/codeonym-oss/flow-reel/issues/224)) ([#232](https://github.com/codeonym-oss/flow-reel/issues/232)) ([0d59df3](https://github.com/codeonym-oss/flow-reel/commit/0d59df319dfa5577578dd8b92944dc3587e95209))
* a script redacts what the reel mustn't show, and a secret goes only where it stays hidden ([#225](https://github.com/codeonym-oss/flow-reel/issues/225)) ([#233](https://github.com/codeonym-oss/flow-reel/issues/233)) ([611c650](https://github.com/codeonym-oss/flow-reel/commit/611c650be652c3e5363490f61120b1a2e9a729a6))
* a script's music plays under its reel, looped, faded and lowered under the voice ([#266](https://github.com/codeonym-oss/flow-reel/issues/266)) ([#269](https://github.com/codeonym-oss/flow-reel/issues/269)) ([558c8e4](https://github.com/codeonym-oss/flow-reel/commit/558c8e48412ace150303051659c0f9896625e881))
* card.chart draws a bar, line or donut chart from the script's data and grows it ([#248](https://github.com/codeonym-oss/flow-reel/issues/248)) ([#254](https://github.com/codeonym-oss/flow-reel/issues/254)) ([dbbd426](https://github.com/codeonym-oss/flow-reel/commit/dbbd426bdaff219d3f760a5d75008385efda09f7))
* card.code shows highlighted code, revealed line by line or typed ([#246](https://github.com/codeonym-oss/flow-reel/issues/246)) ([#252](https://github.com/codeonym-oss/flow-reel/issues/252)) ([35adf23](https://github.com/codeonym-oss/flow-reel/commit/35adf23df80e43c2dacc41f43d3e7ece43d979e9))
* card.diagram draws a Mermaid diagram and builds it part by part ([#247](https://github.com/codeonym-oss/flow-reel/issues/247)) ([#253](https://github.com/codeonym-oss/flow-reel/issues/253)) ([45026f2](https://github.com/codeonym-oss/flow-reel/commit/45026f28280706ddc1acd36c0bd5eb3d1c720dbd))
* card.quote shows what someone said, and who said it ([#299](https://github.com/codeonym-oss/flow-reel/issues/299)) ([#302](https://github.com/codeonym-oss/flow-reel/issues/302)) ([a0f02be](https://github.com/codeonym-oss/flow-reel/commit/a0f02be521848b428d8b27ba9bcfc9cbe9400e90))
* card.steps shows a process, one step after another ([#300](https://github.com/codeonym-oss/flow-reel/issues/300)) ([#303](https://github.com/codeonym-oss/flow-reel/issues/303)) ([0f65b9a](https://github.com/codeonym-oss/flow-reel/commit/0f65b9afe8fc2a42e8b75fd9dc7c82c33198ea74))
* card.table shows a table, its rows one after another, numbers aligned and one row marked ([#276](https://github.com/codeonym-oss/flow-reel/issues/276)) ([#277](https://github.com/codeonym-oss/flow-reel/issues/277)) ([bf2e843](https://github.com/codeonym-oss/flow-reel/commit/bf2e843038ce0b4ce7435a763ea60d5b984326f7))
* card.terminal plays a terminal session, each command typed, then its output ([#249](https://github.com/codeonym-oss/flow-reel/issues/249)) ([#255](https://github.com/codeonym-oss/flow-reel/issues/255)) ([1996881](https://github.com/codeonym-oss/flow-reel/commit/1996881f386171390acd78e2c706cbd8f0ac6fec))
* export a vertical or square reel, cropped along where the camera looks, with the captions burned in ([#294](https://github.com/codeonym-oss/flow-reel/issues/294)) ([#297](https://github.com/codeonym-oss/flow-reel/issues/297)) ([1202740](https://github.com/codeonym-oss/flow-reel/commit/1202740b70d1fd07f5dc65d4aea7cc46d1527036))
* flow-reel key saves API keys in the system keychain, or a file only you can read ([#207](https://github.com/codeonym-oss/flow-reel/issues/207)) ([d681679](https://github.com/codeonym-oss/flow-reel/commit/d681679c0e1a590ad556ca026117796a0592a0d1))
* hold, step and release a run at its gates, from the studio ([#221](https://github.com/codeonym-oss/flow-reel/issues/221)) ([#229](https://github.com/codeonym-oss/flow-reel/issues/229)) ([d7ed12b](https://github.com/codeonym-oss/flow-reel/commit/d7ed12be5102c993b2f4a4a506283216063dc83f))
* notes on a reel, handed to the agent as one request ([#190](https://github.com/codeonym-oss/flow-reel/issues/190)) ([fb90309](https://github.com/codeonym-oss/flow-reel/commit/fb9030989214d4142e7622d275cca7aa563c74f3))
* replay a reel in the studio ([#140](https://github.com/codeonym-oss/flow-reel/issues/140)) ([7584f83](https://github.com/codeonym-oss/flow-reel/commit/7584f831ca12b0c4a46c7aecee3cb04070ec0da2))
* resume a run, time limits, and reels published in order ([#118](https://github.com/codeonym-oss/flow-reel/issues/118)) ([#127](https://github.com/codeonym-oss/flow-reel/issues/127)) ([788b60a](https://github.com/codeonym-oss/flow-reel/commit/788b60a624bfcedb903ecbfe74ea44e7a1dd0f03))
* runs in their own processes, watched and cancelled from any command ([#117](https://github.com/codeonym-oss/flow-reel/issues/117)) ([#126](https://github.com/codeonym-oss/flow-reel/issues/126)) ([34e6f7d](https://github.com/codeonym-oss/flow-reel/commit/34e6f7d0ac10b74e35978bf5b040dde2f57f5e62))
* runs take turns at heavy work ([#119](https://github.com/codeonym-oss/flow-reel/issues/119)) ([#128](https://github.com/codeonym-oss/flow-reel/issues/128)) ([de26b34](https://github.com/codeonym-oss/flow-reel/commit/de26b342a3c7952c706f3682771a978e7a359c4f))
* scripts in the studio ([#136](https://github.com/codeonym-oss/flow-reel/issues/136)) ([b39aed7](https://github.com/codeonym-oss/flow-reel/commit/b39aed751a128f5400a832dc3a932c1c0d96ee1b))
* the flow-reel studio, workspaces and runs, interrupts, and the new cards ([b977363](https://github.com/codeonym-oss/flow-reel/commit/b9773638c7b4aed471229680225d1b01d8afd2de))
* the history of runs, and cleaning it ([#120](https://github.com/codeonym-oss/flow-reel/issues/120)) ([#129](https://github.com/codeonym-oss/flow-reel/issues/129)) ([7ca2364](https://github.com/codeonym-oss/flow-reel/commit/7ca23645533e91266804a649f81b62759a6c7928))
* the live picture of the app in the studio ([#138](https://github.com/codeonym-oss/flow-reel/issues/138)) ([8a301ff](https://github.com/codeonym-oss/flow-reel/commit/8a301ff6e24fc011bff39a438b25e8abfb09ac46))
* the local voice is a server in its own image, and one composer image ([#197](https://github.com/codeonym-oss/flow-reel/issues/197)) ([#201](https://github.com/codeonym-oss/flow-reel/issues/201)) ([9b3a259](https://github.com/codeonym-oss/flow-reel/commit/9b3a25983d1c63a65937e0aa319d3abddd7b1372))
* the page's clock is real time, and a script's date fixes its start ([#220](https://github.com/codeonym-oss/flow-reel/issues/220)) ([#228](https://github.com/codeonym-oss/flow-reel/issues/228)) ([8fca993](https://github.com/codeonym-oss/flow-reel/commit/8fca9938c59167c930ad72df5b33d79e09876c88))
* the plugin asks for a voice when none is set, and names one composer image and the voice server ([#203](https://github.com/codeonym-oss/flow-reel/issues/203)) ([#204](https://github.com/codeonym-oss/flow-reel/issues/204)) ([5813f2a](https://github.com/codeonym-oss/flow-reel/commit/5813f2a6758130371363236d2dcb16c9e6d923fd))
* the plugin's preflight checks that a voice's key is saved, for its server ([#210](https://github.com/codeonym-oss/flow-reel/issues/210)) ([#214](https://github.com/codeonym-oss/flow-reel/issues/214)) ([f0f81e1](https://github.com/codeonym-oss/flow-reel/commit/f0f81e19af8e88200e22aef0fd0e495eb16aea64))
* the reel records where the camera looks, every 100 ms, in focus.json ([#293](https://github.com/codeonym-oss/flow-reel/issues/293)) ([#296](https://github.com/codeonym-oss/flow-reel/issues/296)) ([1995454](https://github.com/codeonym-oss/flow-reel/commit/1995454530176bc33a6f2d57466e3b1b9349e1cb))
* the run engine: state machine, journal and live progress ([#116](https://github.com/codeonym-oss/flow-reel/issues/116)) ([#125](https://github.com/codeonym-oss/flow-reel/issues/125)) ([11981e3](https://github.com/codeonym-oss/flow-reel/commit/11981e3c7911a0564fa4ddcd41a8504d5e870817))
* the score of a run in the studio ([#139](https://github.com/codeonym-oss/flow-reel/issues/139)) ([a11cdef](https://github.com/codeonym-oss/flow-reel/commit/a11cdefa90671950b7d295c8da93bc6030534b67))
* the script editor shows the call being typed, and closes brackets and quotes ([#304](https://github.com/codeonym-oss/flow-reel/issues/304)) ([#305](https://github.com/codeonym-oss/flow-reel/issues/305)) ([9e65339](https://github.com/codeonym-oss/flow-reel/commit/9e65339480bb1232539fd5953b948482cbc298d8))
* the studio checks the reels on a schedule a workspace turns on ([#172](https://github.com/codeonym-oss/flow-reel/issues/172)) ([#180](https://github.com/codeonym-oss/flow-reel/issues/180)) ([845cab8](https://github.com/codeonym-oss/flow-reel/commit/845cab8a9068f40bea8efc2d1342f65acf762abf))
* the studio edits a script, never overwriting a change made elsewhere ([#258](https://github.com/codeonym-oss/flow-reel/issues/258)) ([#263](https://github.com/codeonym-oss/flow-reel/issues/263)) ([7f42063](https://github.com/codeonym-oss/flow-reel/commit/7f42063d7d7930c23a3bf28eb2d2ca2c6905608c))
* the studio is redesigned on shadcn/ui, with a workspace switcher and a guarded settings page ([#314](https://github.com/codeonym-oss/flow-reel/issues/314)) ([8fe4f10](https://github.com/codeonym-oss/flow-reel/commit/8fe4f102f8c752dddde86554f94d309a119a604a))
* the studio starts a new script from a name and the app's address ([#260](https://github.com/codeonym-oss/flow-reel/issues/260)) ([#274](https://github.com/codeonym-oss/flow-reel/issues/274)) ([8dbdab6](https://github.com/codeonym-oss/flow-reel/commit/8dbdab6e96867638a4033f5c7dccfae15ba28d74))
* the studio's editor completes, explains and checks a script as it is typed ([#259](https://github.com/codeonym-oss/flow-reel/issues/259)) ([#268](https://github.com/codeonym-oss/flow-reel/issues/268)) ([1936ed6](https://github.com/codeonym-oss/flow-reel/commit/1936ed66bb714ca007514a21c0140eaaab976e67))
* the studio's Home, what needs you and what happened ([#164](https://github.com/codeonym-oss/flow-reel/issues/164)) ([e6f45c6](https://github.com/codeonym-oss/flow-reel/commit/e6f45c635c3ade38767ae12989df2958c4b6a86d))
* the studio's project switcher and running run ([#160](https://github.com/codeonym-oss/flow-reel/issues/160)) ([c3236bf](https://github.com/codeonym-oss/flow-reel/commit/c3236bfcb15aecf9a2da093815a12e50c1ae01c2))
* the studio's Reels page, the ones that need you first ([#154](https://github.com/codeonym-oss/flow-reel/issues/154)) ([#161](https://github.com/codeonym-oss/flow-reel/issues/161)) ([96f84d9](https://github.com/codeonym-oss/flow-reel/commit/96f84d943c55132df696c44a29ce84e1e9987622))
* the studio's Runs page, now, waiting and the history ([#163](https://github.com/codeonym-oss/flow-reel/issues/163)) ([3ed556b](https://github.com/codeonym-oss/flow-reel/commit/3ed556ba36bc2027559fbf7eb2240eaf68d3c9f0))
* the studio's server and its shell ([#134](https://github.com/codeonym-oss/flow-reel/issues/134)) ([f25b377](https://github.com/codeonym-oss/flow-reel/commit/f25b377545a5839ab436d8f5ac341a2bb236d857))
* the studio's Settings screen sets the configuration, saves keys and tries the voice ([#209](https://github.com/codeonym-oss/flow-reel/issues/209)) ([#216](https://github.com/codeonym-oss/flow-reel/issues/216)) ([deda8e6](https://github.com/codeonym-oss/flow-reel/commit/deda8e6eef120cd9087778297f6f6c0f0d1d6381))
* the studio's Share tab makes a vertical or square reel ([#295](https://github.com/codeonym-oss/flow-reel/issues/295)) ([#306](https://github.com/codeonym-oss/flow-reel/issues/306)) ([5f99c0d](https://github.com/codeonym-oss/flow-reel/commit/5f99c0d20d80ebcf78925912d69ba1a39041a7bd))
* the studio's Share tab saves a poster from any moment of a reel ([#273](https://github.com/codeonym-oss/flow-reel/issues/273)) ([#279](https://github.com/codeonym-oss/flow-reel/issues/279)) ([1858375](https://github.com/codeonym-oss/flow-reel/commit/18583751e3aa725dfc2d4f1a063fcfbc2506f9e9))
* the studio's Share tab shows a reel's chapters as video sites read them, to copy ([#261](https://github.com/codeonym-oss/flow-reel/issues/261)) ([#278](https://github.com/codeonym-oss/flow-reel/issues/278)) ([f3cf3b2](https://github.com/codeonym-oss/flow-reel/commit/f3cf3b257b41f0ca87c3f90ae0d175c8ec38624b))
* use the app in a held recording, from the studio tab that holds it ([#223](https://github.com/codeonym-oss/flow-reel/issues/223)) ([#231](https://github.com/codeonym-oss/flow-reel/issues/231)) ([e3cf6fd](https://github.com/codeonym-oss/flow-reel/commit/e3cf6fd1f731b022c8e97df8a2221b314d8e5247))
* watch a run live in the studio ([#137](https://github.com/codeonym-oss/flow-reel/issues/137)) ([05134aa](https://github.com/codeonym-oss/flow-reel/commit/05134aa0eebe15c235d2682bd8d279e2d4e678ab))
* with no voice set, a compose makes a silent reel with captions ([#198](https://github.com/codeonym-oss/flow-reel/issues/198)) ([#202](https://github.com/codeonym-oss/flow-reel/issues/202)) ([633aca4](https://github.com/codeonym-oss/flow-reel/commit/633aca440dcb7d96743aae5f19e6a02032118b1d))
* workspaces in the studio ([#135](https://github.com/codeonym-oss/flow-reel/issues/135)) ([a1c5f33](https://github.com/codeonym-oss/flow-reel/commit/a1c5f3311e4ab843d25e12f41b9d9ba40d782b0c))
* workspaces, scripts named *.reel.ts and one output folder ([#114](https://github.com/codeonym-oss/flow-reel/issues/114)) ([#123](https://github.com/codeonym-oss/flow-reel/issues/123)) ([85354c4](https://github.com/codeonym-oss/flow-reel/commit/85354c4fa58446f80ec46d538372f88640ec31e3))


### Bug Fixes

* a mix whose peaks stand high above its voice still reaches its loudness target ([#241](https://github.com/codeonym-oss/flow-reel/issues/241)) ([#242](https://github.com/codeonym-oss/flow-reel/issues/242)) ([930b714](https://github.com/codeonym-oss/flow-reel/commit/930b714d92972df064c99909674eaabb6b8b53a0))
* a press's keycaps end where the next press's start, so two never overlap ([#309](https://github.com/codeonym-oss/flow-reel/issues/309)) ([#312](https://github.com/codeonym-oss/flow-reel/issues/312)) ([88dc47d](https://github.com/codeonym-oss/flow-reel/commit/88dc47d296d873a9defdd51a62cadc8a5ef7e81e))
* a redact that finds by text no longer scrambles typing into a code editor ([#308](https://github.com/codeonym-oss/flow-reel/issues/308)) ([#311](https://github.com/codeonym-oss/flow-reel/issues/311)) ([0b9da91](https://github.com/codeonym-oss/flow-reel/commit/0b9da91545c4f41d1c3ae3f37931a315adea6661))
* a vertical or square reel keeps the element the camera zooms on ([#310](https://github.com/codeonym-oss/flow-reel/issues/310)) ([#313](https://github.com/codeonym-oss/flow-reel/issues/313)) ([69990b7](https://github.com/codeonym-oss/flow-reel/commit/69990b7b60df00a1088cffc17a9a516fba39933a))
* errors count a script's steps from 1, as the studio does ([#177](https://github.com/codeonym-oss/flow-reel/issues/177)) ([bdcdfb1](https://github.com/codeonym-oss/flow-reel/commit/bdcdfb18b21692db68eb65cbf9beaa3f984e6214))
* run again on save catches a save its watcher missed ([#195](https://github.com/codeonym-oss/flow-reel/issues/195)) ([e33871b](https://github.com/codeonym-oss/flow-reel/commit/e33871b040ec2492949d78cf78a286172736585c))
* the npm package leaves out the card bundles, which only the image uses ([#290](https://github.com/codeonym-oss/flow-reel/issues/290)) ([#291](https://github.com/codeonym-oss/flow-reel/issues/291)) ([9fd3073](https://github.com/codeonym-oss/flow-reel/commit/9fd3073d27f84cfb273cc09eb867d4bdce9c799c))
* the studio answers while a run's image is pulled or built ([#147](https://github.com/codeonym-oss/flow-reel/issues/147)) ([b0df1a7](https://github.com/codeonym-oss/flow-reel/commit/b0df1a707dd6977ba37bd68d116ff2511ff9f504))
* the voice image waits and tries again when Hugging Face is busy ([#288](https://github.com/codeonym-oss/flow-reel/issues/288)) ([#289](https://github.com/codeonym-oss/flow-reel/issues/289)) ([d8b456c](https://github.com/codeonym-oss/flow-reel/commit/d8b456c38d2f240c813343c894856899263ce318))
* while a cover finds by text, an element whose text changes stays hidden until it is covered ([#225](https://github.com/codeonym-oss/flow-reel/issues/225)) ([#240](https://github.com/codeonym-oss/flow-reel/issues/240)) ([65935b5](https://github.com/codeonym-oss/flow-reel/commit/65935b58173a3e7f9d5b1c42012e5f50bb00b4bd))

## [0.7.0](https://github.com/codeonym-oss/flow-reel/compare/v0.6.0...v0.7.0) (2026-11-24)


### Features

* compose cloud voices in a smaller image ([#101](https://github.com/codeonym-oss/flow-reel/issues/101)) ([#102](https://github.com/codeonym-oss/flow-reel/issues/102)) ([f96c6aa](https://github.com/codeonym-oss/flow-reel/commit/f96c6aa76ff4da6fa144e2777e2e8fbb52a66e04))

## [0.6.0](https://github.com/codeonym-oss/flow-reel/compare/v0.5.0...v0.6.0) (2026-11-23)


### Features

* compose faster, with quicker card frames and no master file ([#95](https://github.com/codeonym-oss/flow-reel/issues/95)) ([5920369](https://github.com/codeonym-oss/flow-reel/commit/592036942712c26f42a41ac0e5fc89c757de06fb))

## [0.5.0](https://github.com/codeonym-oss/flow-reel/compare/v0.4.0...v0.5.0) (2026-11-17)


### ⚠ BREAKING CHANGES

* add feature, image and compare cards, and retire showFrame ([#78](https://github.com/codeonym-oss/flow-reel/issues/78)) (#83)

### Features

* add feature, image and compare cards, and retire showFrame ([#78](https://github.com/codeonym-oss/flow-reel/issues/78)) ([#83](https://github.com/codeonym-oss/flow-reel/issues/83)) ([9c82c07](https://github.com/codeonym-oss/flow-reel/commit/9c82c07af059216919c19a8c03d714f0fb266212))
* insert cards into reels, drawn in the brand's theme with transitions ([#77](https://github.com/codeonym-oss/flow-reel/issues/77)) ([#82](https://github.com/codeonym-oss/flow-reel/issues/82)) ([86e5174](https://github.com/codeonym-oss/flow-reel/commit/86e5174388a8cea0d6400f81958888bf5be7d679))
* show callouts, highlights and lower thirds over the app ([#79](https://github.com/codeonym-oss/flow-reel/issues/79)) ([#84](https://github.com/codeonym-oss/flow-reel/issues/84)) ([cec4323](https://github.com/codeonym-oss/flow-reel/commit/cec432357bf2ba3e114d9daf2affcac33fccc8e8))

## [0.4.0](https://github.com/codeonym-oss/flow-reel/compare/v0.3.1...v0.4.0) (2026-11-16)


### Features

* skip a wait in a reel ([#62](https://github.com/codeonym-oss/flow-reel/issues/62)) ([#67](https://github.com/codeonym-oss/flow-reel/issues/67)) ([f97bf62](https://github.com/codeonym-oss/flow-reel/commit/f97bf62c95ad9837ca2dc7c55520717bfd3509f8))
* speed up a wait in a reel ([#61](https://github.com/codeonym-oss/flow-reel/issues/61)) ([#63](https://github.com/codeonym-oss/flow-reel/issues/63)) ([7988cee](https://github.com/codeonym-oss/flow-reel/commit/7988cee8f3a64a623f5a728e0661dfc38c7a456e))

## [0.3.1](https://github.com/codeonym-oss/flow-reel/compare/v0.3.0...v0.3.1) (2026-11-15)


### Bug Fixes

* default the OpenRouter voice to a model OpenRouter has ([#56](https://github.com/codeonym-oss/flow-reel/issues/56)) ([#57](https://github.com/codeonym-oss/flow-reel/issues/57)) ([834755b](https://github.com/codeonym-oss/flow-reel/commit/834755bf9064faf55932802472629f597bd23b38))

## [0.3.0](https://github.com/codeonym-oss/flow-reel/compare/v0.2.0...v0.3.0) (2026-11-15)


### Features

* speak comments with a cloud voice ([#49](https://github.com/codeonym-oss/flow-reel/issues/49)) ([#50](https://github.com/codeonym-oss/flow-reel/issues/50)) ([d9475c4](https://github.com/codeonym-oss/flow-reel/commit/d9475c459d1a3eceadee2470dfba7e05f8309842))

## [0.2.0](https://github.com/codeonym-oss/flow-reel/compare/v0.1.2...v0.2.0) (2026-11-15)


### ⚠ BREAKING CHANGES

* the mute flag is now --no-sound; --no-sfx is rejected as an unknown option.
* the event log is version 4; flow-reel compare reads only reels with a version 4 event log.
* results are no longer written as loose files beside the script, .flow-reel/ is no longer used, and compare takes reel folders instead of transcript files.
* demo, step and sfx are replaced by script, comment and sound; `flow-reel record` is now `flow-reel compose`; transcript version 2 and event log version 3.

### Features

* compose each script into a reel folder with a manifest ([#31](https://github.com/codeonym-oss/flow-reel/issues/31)) ([#39](https://github.com/codeonym-oss/flow-reel/issues/39)) ([745eb95](https://github.com/codeonym-oss/flow-reel/commit/745eb950b7550d11c4053f27b2148053426e3d82))
* configure the composer's voice and integration, and reuse voiced comments ([#33](https://github.com/codeonym-oss/flow-reel/issues/33)) ([#41](https://github.com/codeonym-oss/flow-reel/issues/41)) ([6aa66c4](https://github.com/codeonym-oss/flow-reel/commit/6aa66c4cd55262c27567fa832ea73f2decfb2e72))
* direct the picture with effect words that override automatic polish ([#32](https://github.com/codeonym-oss/flow-reel/issues/32)) ([#40](https://github.com/codeonym-oss/flow-reel/issues/40)) ([0c6018f](https://github.com/codeonym-oss/flow-reel/commit/0c6018fec6a3f0ee2ac134a7edac70f37de9ade1))
* name the mute flag --no-sound and play chained sounds on every action ([#34](https://github.com/codeonym-oss/flow-reel/issues/34)) ([#42](https://github.com/codeonym-oss/flow-reel/issues/42)) ([e26042b](https://github.com/codeonym-oss/flow-reel/commit/e26042b750d5253c271e0de7b9fe14ec5a1d84a7))
* write scripts with comment and sound words ([#30](https://github.com/codeonym-oss/flow-reel/issues/30)) ([516774d](https://github.com/codeonym-oss/flow-reel/commit/516774d4a445ca6c48a498e0b258937088ee5a67))

## [0.1.2](https://github.com/codeonym-oss/flow-reel/compare/v0.1.1...v0.1.2) (2026-11-14)


### Bug Fixes

* make wrapped actions faithful and stop odd viewports hanging the recorder ([#1](https://github.com/codeonym-oss/flow-reel/issues/1)) ([#23](https://github.com/codeonym-oss/flow-reel/issues/23)) ([c54f921](https://github.com/codeonym-oss/flow-reel/commit/c54f921d8cd5f62aa03aa2f7c8753e3c8d963793))

## [0.1.1](https://github.com/codeonym-oss/flow-reel/compare/v0.1.0...v0.1.1) (2026-11-13)


### Bug Fixes

* isolate npm registry consumer from checkout ([#9](https://github.com/codeonym-oss/flow-reel/issues/9)) ([#18](https://github.com/codeonym-oss/flow-reel/issues/18)) ([aba28ff](https://github.com/codeonym-oss/flow-reel/commit/aba28ffed308826ebed9edf2e47698fd53d8beb0))

## 0.1.0 (2026-11-12)


### Features

* add click, typing and action sound effects ([#8](https://github.com/codeonym-oss/flow-reel/issues/8)) ([#15](https://github.com/codeonym-oss/flow-reel/issues/15)) ([3d9d487](https://github.com/codeonym-oss/flow-reel/commit/3d9d4873a7f3f429823482617143fc130514b63e))
* add verified multi-arch release publishing ([#9](https://github.com/codeonym-oss/flow-reel/issues/9)) ([#16](https://github.com/codeonym-oss/flow-reel/issues/16)) ([ba70a7f](https://github.com/codeonym-oss/flow-reel/commit/ba70a7f60961d8d7c65f71ca82bfa2ae0dffeef3))
* fit narration, mux audio and compare recordings ([#5](https://github.com/codeonym-oss/flow-reel/issues/5)) ([#13](https://github.com/codeonym-oss/flow-reel/issues/13)) ([bd9ea78](https://github.com/codeonym-oss/flow-reel/commit/bd9ea78fd9e5f5415db091efddcc599212091844))
* generate offline Qwen narration clips ([#4](https://github.com/codeonym-oss/flow-reel/issues/4)) ([#12](https://github.com/codeonym-oss/flow-reel/issues/12)) ([2e1e32d](https://github.com/codeonym-oss/flow-reel/commit/2e1e32dbdc5422d25006348f9145a5586b358772))
* preserve narration and write SRT/VTT captions ([#3](https://github.com/codeonym-oss/flow-reel/issues/3)) ([#11](https://github.com/codeonym-oss/flow-reel/issues/11)) ([108af29](https://github.com/codeonym-oss/flow-reel/commit/108af299010b12591ea4a55824d5ee6c193a8161))
* record a demo script in a sandbox as a silent MP4 with step timings ([#2](https://github.com/codeonym-oss/flow-reel/issues/2)) ([#10](https://github.com/codeonym-oss/flow-reel/issues/10)) ([1fa4e5d](https://github.com/codeonym-oss/flow-reel/commit/1fa4e5dc3f782d902acd1c66ffd574f0d8b7cd06))
* render cursor, click ripples and automatic zoom ([#7](https://github.com/codeonym-oss/flow-reel/issues/7)) ([#14](https://github.com/codeonym-oss/flow-reel/issues/14)) ([4dc3740](https://github.com/codeonym-oss/flow-reel/commit/4dc374072dacfa5cdd70801a9199fa2f92cd7695))
