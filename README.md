# CodeVerse AI

> Source snapshot of the CodeVerse AI MVP. The expanded curriculum currently visible in the deployed preview is a separately generated deployment snapshot and has not yet been synchronized into the Lovable source workspace.

A high-fidelity DSA learning frontend MVP. The centerpiece is a deterministic, bounded educational trace interpreter — **not an arbitrary JavaScript runner**. No authentication, persistent account data, production sandbox, or live AI API is implemented.

## Setup

Requires Bun and a current Node.js runtime.

```sh
bun install
bun run dev -- --port 8080
bun run test -- --maxWorkers=2
bun run build
```

## Pages
- `/`: product landing page with a procedural isometric array illustration.
- `/dashboard`: clearly labeled sample XP, streaks, study activity, and achievements.
- `/learn`: searchable topic catalog. Search, category, and difficulty are URL state.
- `/visualizer`: editable syntax-highlighted textarea, R3F/Drei 3D array or stack, 2D fallback, timeline, speed, playback controls, event log, and contextual demo tutor. `sample=array|stack|bubble`, `view=2d|3d`, `tutor=true` are supported URL parameters. The tutor is always visible.

## Architecture
TanStack Start + React 19 + TypeScript + Tailwind v4, shadcn/Radix Select, Framer Motion, Three.js with React Three Fiber 9 / Drei 10. File-based routes in `src/routes`; reusable UI in `src/components/codeverse`. `src/lib/trace.ts` contains pure typed trace logic; `src/test/trace.test.ts` covers operations and rejection rules. 3D is lazy-loaded in a browser-only workspace, with WebGL detection and an error-boundary fallback. No external model or font assets are required by the scene. Site fonts load from Google Fonts, with local fallbacks.

Each trace event contains its kind, source line, immutable numeric array snapshot, highlighted indices, and message. Playback selects snapshots; it never runs input. Editing marks the trace stale and disables playback until Run Trace. All edits, traces, and tutor conversations are session state, discarded on navigation/reload. Dashboard data is illustrative and is not updated by traces.

## Supported syntax
Exactly one numeric array declaration per program. Simple statements require semicolons. Whitespace and `//` or `/* */` comments are supported.

```js
const arr = [3, 1, 2];
arr.push(4);
arr.pop();
arr[0] = 9;
[arr[0], arr[1]] = [arr[1], arr[0]];
arr.forEach((value) => console.log(value));
for (let i = 0; i < arr.length; i++) { console.log(arr[i]); }
bubbleSort(arr);
```

`bubbleSort` is an educational built-in recognized by the parser, not a globally executed JS function. Arrays named `stack` use the same push/pop semantics. Bounds: 24 elements; finite numbers within -9999..9999; 12,000 source characters; 1,000 events. Invalid input returns a line-specific diagnostic and no partial trace. No `eval`, `new Function`, expressions, imports, asynchronous work, recursion, or arbitrary loops/functions. Bubble Sort emits comparison/swap events, uses an early-exit optimization, and sorts ascending.

## Environment variables
No environment variables or API credentials are required for this local MVP. No `.env` is needed. Do not put secret keys into browser-visible `VITE_*` variables. Future AI calls should run server-side through the Lovable AI Gateway SDK with secrets stored in project settings, never in source or the browser.

## Verification
`bun run test -- --maxWorkers=2` checks routing plus trace behavior, immutable snapshots, source-line diagnostics, malformed/unsupported code, input bounds, traversal, stack LIFO, and Bubble Sort. Browser checks should cover Run Trace, dirty-code state, play/pause/step/replay, timeline seek, sample changes, 2D fallback, tutor responses, navigation, and mobile layout. Actual GPU smoothness should be assessed on real devices.

## Next steps toward production
1. **Secure execution:** retain the constrained interpreter for lessons. If supporting full code later, build a separate authenticated server-side sandbox service with process/container isolation, no filesystem/network access by default, CPU/memory/output/time limits, and a validated, versioned trace protocol. Never treat client parsing as a security boundary for a future execution service.
2. **Authentication:** add real sign-in and enforce authorization in every protected server function/handler. Demo dashboard values must be replaced with genuine per-user progress, not exposed as account data.
3. **Persistence:** enable Lovable Cloud, add per-user progress/session/challenge records, ownership policies, and controlled writes. Store learning progress in Cloud rather than browser storage.
4. **Live AI:** replace the local `answer` function with authenticated, validated server-side Gateway calls. Send only the minimum necessary code/trace context, disclose transmission to users, include loading/failure states, and keep DEMO labeling until actual responses are connected.
5. **Deployment / Vercel:** the current project uses Lovable’s TanStack deployment configuration, not a Vercel adapter. Publishing through Lovable is supported. A separate Vercel deployment requires selecting a compatible TanStack Start runtime/adapter, configuring the build/output and secrets for that target, and verifying SSR, server-function behavior, asset paths, and deep links. Do not assume the current Worker-oriented setup can be deployed unchanged.
6. **Content:** expand authored lessons/challenges and validate educational examples before release; add real assessment and progress tracking when persistence is available.

## Accessibility and limitations
Keyboard-labeled controls, visible focus rings, skip link, live step/diagnostic/tutor regions, semantic page headings, reduced-motion CSS, and a text-readable 2D scene are included. Camera auto-rotation is opt-in. Color is supplemented by labels and event text. The syntax-highlighted editor is a transparent editable textarea over a non-interactive highlighted mirror, not Monaco. Numeric inputs only; one structure per trace; no saved accounts, no real completion/XP awards, no backend or live AI. Demo responses are deterministic and contextual, not generated by a model.