# Vector Siege · Version history and future plans

[Play](https://smanley.github.io/blocks/) · [Game design](game-design.md) · [Engine and testing](engineering.md)

The released game runs in the browser. The desktop and mobile editions share four campaign levels and an eight-stage Random mode. The [iOS plan](#proposed-ios-release) below is a proposal. Neither source branch contains an Xcode project.

## Release history

| Checkpoint | Design change |
| --- | --- |
| [v1.0.0](https://github.com/smanley/blocks/tree/v1.0.0) | The first playable Gatehouse established the head-on cannon view, vector outlines and damage by displacement. Stacked masonry, arches and keystones let an impact travel upward and loose stones fall back onto their supports. Victory required moving more than half the castle. |
| [v1.1.0](https://github.com/smanley/blocks/tree/v1.1.0) | High Citadel introduced progression, larger granite foundations and arched windows. The second castle made choosing a support more important. Both levels still used the original majority rule. |
| [v1.2.0](https://github.com/smanley/blocks/tree/v1.2.0) | Triple Crown added three defenses at different depths. Per-level goals kept the first target above 50%, raised High Citadel to 65% and set Triple Crown to 75%. |
| [v1.3.0](https://github.com/smanley/blocks/tree/v1.3.0) | A mode selector separated the fixed Campaign from eight seeded Random stages. Castles grew wider, taller and more elaborate, with at most one extra front wall. The seed made layouts shareable. |
| [v1.3.0-mobile.1](https://github.com/smanley/blocks/tree/v1.3.0-mobile.1) | Slow play on an iPhone 16 prompted a separate mobile edition. Lower physics frequency, fewer solver iterations, simpler secondary breaks and a cap on rendered pixels reduced work per frame. |
| [v1.3.0-mobile.2](https://github.com/smanley/blocks/tree/v1.3.0-mobile.2) | Relative dragging across the entire playfield fixed vertical aiming when the thumb was below the structure. A second thumb could fire during a drag. |
| [v1.3.1](https://github.com/smanley/blocks/tree/v1.3.1) and [mobile.1](https://github.com/smanley/blocks/tree/v1.3.1-mobile.1) | Refresh and reset now generate a new castle at the current Random stage. Mobile also stabilized viewport changes during aiming and handled rapid taps on Fire during reload. These builds formed the [first public release](https://github.com/smanley/blocks/commit/4587398057738e29fe2795d59567f9c163957820). |
| [v1.4.0](https://github.com/smanley/blocks/tree/v1.4.0) and [mobile.1](https://github.com/smanley/blocks/tree/v1.4.0-mobile.1) | Five Towers added a fourth campaign challenge at 75%. Random now mixes connected castles with three, five and seven independent towers. Wider gaps isolate collapses. The desktop simulation gained protection against premature fracture during settlement. [Both editions went live together.](https://github.com/smanley/blocks/commit/56b9e5d5ff908e080a8177eb05314cf3d82a2b46) |

### What has been checked

- Mobile browser regression checks included twelve quick Fire taps without a resize and a sequence of ten viewport changes that settled into one resize.
- The tower release included settlement checks on 48 generated layouts per edition, winning simulations for the six possible tower stages and browser checks with mouse and touch input.
- The documentation review reran the 26 desktop and 27 mobile tests and recorded the [stage-eight physics benchmark](engineering.md#benchmark). The [campaign images](game-design.md#campaign) and [Random example](game-design.md#random-mode) show the v1.4 browser builds.

Browser emulation can reproduce input events and viewport changes. It cannot establish sustained frame rate, battery use or thermal behavior on an iPhone. Those need on-device tests.

## Publication and handoff

| Branch | Role | Play |
| --- | --- | --- |
| [main](https://github.com/smanley/blocks/tree/main) | Desktop source and documentation | [Desktop](https://smanley.github.io/blocks/desktop/) |
| [mobile](https://github.com/smanley/blocks/tree/mobile) | Touch-optimized source and the same documentation | [Mobile](https://smanley.github.io/blocks/mobile/) |
| [gh-pages](https://github.com/smanley/blocks/tree/gh-pages) | Static launcher, `.nojekyll` and two self-contained builds | [Automatic selection](https://smanley.github.io/blocks/) |

The [launcher](https://github.com/smanley/blocks/blob/gh-pages/index.html) selects mobile when the primary pointer is coarse or the device has touch input and lacks hover. It preserves the query string and hash. A shared link such as [stage eight with seven towers](https://smanley.github.io/blocks/#random-8-00000000) therefore works on either device. Direct edition links bypass this selection.

### Maintaining the two builds

Start from a fresh clone with Node.js 24, npm and Git. These commands create three sibling directories, each on its own branch.

```sh
git clone https://github.com/smanley/blocks.git blocks
cd blocks
git worktree add -b mobile ../blocks-mobile origin/mobile
git worktree add -b gh-pages ../blocks-pages origin/gh-pages
npm ci && npm test && npm run build
(cd ../blocks-mobile && npm ci && npm test && npm run build)
```

- Keep the layout definitions, scoring rules and Random seed behavior aligned across editions. Preserve the [mobile performance and input differences](engineering.md#rendering-input-and-performance). Run the tests in both directories after shared changes.
- Keep `docs/` synchronized on both source branches. When changing the design, update the affected screenshots, counts, seed examples and README links. Documentation changes alone require no Pages deployment.
- For a game release, update the affected package versions and tags. Check both built files offline and follow the [browser checklist](engineering.md#browser-and-release-checks). Stage the tested artifacts for Pages from the `blocks` directory with the commands below.

```sh
cp dist/index.html ../blocks-pages/desktop/index.html
cp ../blocks-mobile/dist/index.html ../blocks-pages/mobile/index.html
git -C ../blocks-pages status --short
```

Review the changed files, update the launcher description if needed, then commit and push the relevant branches. Publishing the Pages branch is a separate step from pushing source. Verify that both served files match the builds and that direct and automatically routed level links work. Retain the previous release tags and Pages commit for rollback.

## Proposed iOS release

**Goal.** Offer the game free on iPhone, playable offline with the same level designs, aiming behavior and scoring as the mobile browser edition. Keep both browser editions available. Start with no accounts, ads, tracking or in-app purchases.

### Start on the Mac

Run Codex in a local checkout on the Mac that has Xcode and access to the test phone. This keeps signing prompts, device pairing and debugging together. From a fresh directory, create an isolated development branch from the mobile build.

```sh
git clone --branch mobile https://github.com/smanley/blocks.git vector-siege-ios
cd vector-siege-ios
git switch -c ios
npm ci
npm test
npm run build
```

A new Codex session can start with this request.

> Read docs/game-design.md, docs/engineering.md and docs/history.md. On the ios branch, package the mobile build for offline iPhone play. Preserve browser behavior. Build and test in the simulator, then prepare a physical-device test. Leave App Store submission for a separate decision.

A reachable Mac with SSH can also run command-line builds. Keep account sign-in, two-factor verification, device trust and signing approvals on the Mac and phone. Keep passwords, private keys and signing material out of chat and the repository.

### First playable build

1. Use [Capacitor](https://capacitorjs.com/docs/getting-started) with `webDir` set to `dist`. Bundle the built HTML locally. Follow the [iOS setup guide](https://capacitorjs.com/docs/ios) for compatible Xcode tooling and WKWebView integration. Rebuild and sync after web changes. Verify a cold launch in airplane mode.
2. Give the app an icon, launch screen and safe-area layout. Pause simulation and audio on interruption. Restore the round on return while the process is alive. Store the selected stage, seed, sound setting and best winning shot counts locally. Keep **New run** and **Shuffle** explicit. Decide separately whether to save live rigid-body state across process termination.
3. Prototype optional haptics on firing and victory. Keep feedback sparse during collapses. Defer online rankings until score comparison across seeds and physics versions has a fair definition.
4. Test in Simulator and on an iPhone 16. Use the [benchmark layout](https://smanley.github.io/blocks/mobile/#random-8-1234abcd) for repeated volleys. Check long frames during secondary collapses, rapid taps, two-thumb aiming, orientation changes, audio interruptions, offline relaunch and sustained device temperature. Compare with the mobile browser on the same phone.

### Before distribution

- A [free Apple developer account](https://developer.apple.com/help/account/basics/about-your-developer-account/) supports limited personal device testing. The [Apple Developer Program](https://developer.apple.com/programs/) lists US$99 per membership year for distribution, separate from the game's proposed free price. Confirm current regional pricing when enrolling.
- Review [App Review Guidelines 4.2 and 5.1.1](https://developer.apple.com/app-store/review/guidelines/) for minimum functionality and privacy. Demonstrate the complete offline game and its device features. Include a privacy policy in the app and in App Store Connect. Check disclosures against the actual build and all dependencies.
- Prepare a support URL, description, age rating, device screenshots, app icon and review notes. Set the price to free. Test the signed build with TestFlight, resolve feedback and follow [Apple's submission checklist](https://developer.apple.com/app-store/submitting/). App Review determines approval.
