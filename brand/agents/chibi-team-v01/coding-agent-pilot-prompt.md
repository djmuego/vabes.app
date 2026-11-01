# Future coding-agent handoff: one real 3D Vabes pilot

This file is a prepared prompt, not an execution record. The current request creates reference assets and this handoff only. Do not start this task, install tools, generate models, integrate assets, publish, restart applications or schedule work merely because this file exists. Execute the following only when the owner explicitly assigns the 3D pilot to you.

## Goal and strict scope

Create one reviewable, genuinely three-dimensional pilot of **Vabes / Вабес**, the great-grey-owl chief architect/product character, using only the `01-vabes` references below. A later owner decision must accept this pilot before any work on the other seven characters. Those seven are reference-only, pending that decision. There is no authorization for runtime/widget/browser/site integration, renaming approved characters or stable IDs, changing jobs/voices/history, deployment, background jobs, service changes or server/application restarts.

Read `D:\project\vabes.app\CLAUDE.md` and any applicable AGENTS.md before acting. User communication and user-facing documentation are Russian; code comments, this prompt, handoffs and agent-only plans are English. Preserve all existing character art/provenance. Never modify the owner-approved runtime family to demonstrate the experiment.

## Real input files and output boundary

Repository: `D:\project\vabes.app` (the former `vibes.app` spelling is obsolete).

- Master: `D:\project\vabes.app\brand\agents\chibi-team-v01\01-vabes\master.png`
- Four-view sheet: `D:\project\vabes.app\brand\agents\chibi-team-v01\01-vabes\turnaround.png`
- Provenance: `D:\project\vabes.app\brand\agents\chibi-team-v01\01-vabes\provenance.json`
- Original selection board, character **1 only**: `D:\project\vabes.app\brand\agents\chibi-team-v01\references\selection-board.png`
- Package manifest: `D:\project\vabes.app\brand\agents\chibi-team-v01\manifest.json`

The corrected `turnaround.png` supersedes `turnaround-draft.png`; do not use the draft as the modeling authority. The sheet order is front, side, back, front three-quarter. The master is the main identity/material reference; use the sheet to reconcile volumes and hidden surfaces. These are approximate AI-generated design references, not calibrated orthographic projections and not an existing mesh.

Keep all newly authorized pilot source/export/viewer/report files in a new isolated directory, for example `D:\project\vabes.app\brand\agents\chibi-team-v01\pilot-3d\01-vabes\`. Check for another active writer and existing contents first. Do not overwrite source art. No integration into `app`, `widget`, `site` or production paths. No model/mesh is supplied by this package.

## Preflight: establish facts before choosing an implementation

1. Inspect every reference image visually, not just filenames. Check complete silhouette, scale, three-digit hands, head/body ratio, chest badge, front-vs-three-quarter distinction, material continuity and true back/profile. Record a short discrepancy list and the geometry choices needed to make one consistent object. A level head in the modeling sheet takes priority over the master's gentle pose tilt; retain the friendly character.
2. Verify the actual authoring tools and export capabilities available now. The read-only packaging audit on 2026-11-01 found native `DrawingGroup`/`GeometryDrawing` code in `D:\project\vabes.app\widget\OwlAvatar.cs`, loading `widget\owl-avatar.svg` from `widget\VabesWidget.cs`; browser characters were SVG. Root `package.json` declared only `fontkit` and `pdfkit`. No existing GLB/GLTF/BLEND or 3D loader/viewer was found in checked `app`, `widget`, `site`, `tools`, and `brand` files. Blender was not on PATH or in the standard Program Files/Scoop/WinGet locations that were checked. This is a bounded observation, not proof that Blender is absent everywhere or that no unrelated worktree contains 3D tools. Recheck what you actually use.
3. Report the concrete tool gap honestly. Do not assume a WPF/SVG renderer can load GLB. Use an already available appropriate authoring tool, or an explicit mesh-authoring method with genuinely editable source and a verifiable GLB export. If no feasible local toolchain exists, stop the dependent modeling step and ask for the smallest necessary owner decision. Do not install software, buy credits, connect paid external services, request credentials or switch billing without approval. Do not claim a specific model/service is available without checking.
4. Inspect the current widget without changing it, identify representative avatar sizes and any available rendering/performance baselines. Propose measurable budgets appropriate to that environment. Do not invent arbitrary exact triangle/texture/frame-time limits or claim WPF and a browser viewer are directly comparable. State missing measurements and hardware/renderer differences. Do not start the real application or services just to obtain a baseline without authorization.

## Identity and geometry

- A kind, capable, slightly funny **great grey owl**, with a broad **round grey feather mane**, a gentle V-shaped facial pattern, giant warm **amber eyes**, tiny dark beak, and **no pointed ear tufts**. Do not substitute a white snowy owl or a long-eared owl. Preserve avian character rather than a tall human superhero.
- Chibi proportions: head including mane approximately **45% of standing height**, compact rounded torso, short legs and short arms. Treat 45% as a design target to assess visually, not a claim that the generated images are metrically exact.
- White and graphite armor with restrained brushed-gold trim; one clear large **V** on the front chest. Keep the V readable at representative widget sizes. Do not add a V on the back or invent a new identity/logo system.
- Each robotic hand has **three digits total, including the thumb**. Model real finger shapes and accessible wrist/elbow/shoulder joints. Match the hand silhouette across sides. Full feet/talons must remain visible and rest on a consistent ground plane.
- Build coherent rounded volumes and a few readable feather **clumps**. Do not turn every rendered feather into separate high-density geometry. Use broad armor plates, simple separable joints and readable silhouette; simplify microdetail that will disappear at small display sizes.
- Real depth must be visible through orbit, side and back views, including eyes/beak/head, torso, arms, fingers and feet. A PNG on a plane, billboard, camera-facing sprite, warped card or pre-rendered turntable is not a successful 3D pilot.
- Keep emissive chest/eye/joint accents in separate controllable materials or channels. Use restrained emission and avoid baking studio shadows/highlights into all surfaces. Preserve sensible normals, pivots, transforms, scale and material naming.
- No fused handheld props. Any later tool/screen/IT accessory must be a separate optional attachable object with a documented attachment point and the ability to hide it. The neutral pilot needs no prop.

## Editable source, rig and isolated viewer

Deliver an actual GLB with geometry and an editable native mesh/scene source (for example a `.blend` if Blender is the verified authoring tool), plus any necessary textures and reproducible export instructions. A generation script is useful for reproducibility but must not replace the editable mesh/scene deliverable. Do not relabel PNGs or metadata as model files.

Use only a local isolated viewer/review harness appropriate to the verified environment; keep it outside application runtime code. It must support orbit/zoom and explicit front, side, back and three-quarter inspection, a neutral light/background, a ground reference, and a wireframe or equivalent visible topology inspection mode. If a viewer dependency is missing, identify it and follow the approval boundary; do not add an unapproved runtime dependency. Do not auto-launch a server or fetch external viewer scripts. If a server is truly required, prepare the files and report the exact proposed start command for the owner's decision.

Aim for a simple honest rig: body/head, arms/hands and feet as practical for this pilot. Support a neutral stance and, where the rig actually supports them, gentle idle, blink, gaze and a friendly wave. Separate mesh, rig and clip completion status; a rendered pose is not proof of a rig or an exported animation. Mark unsupported eye/eyelid/finger or other controls and clips explicitly as pending. Do not fake missing controls with a flat face texture and claim full articulation.

If clips are implemented, document names, durations, tracks and loop behavior. Idle should loop without a pose jump; blink should close/reopen cleanly; gaze should stay readable and avoid eye penetration; wave should avoid self-intersection and keep planted feet. Check arm rotation and joint clearances without stretching armor into rubber. Do not promise all clips before testing them.

## Verification and review evidence

1. Export the GLB, then **reload that exported file** into a clean viewer/import session. Verify geometry, materials, normals, scale, orientation, transforms, hierarchy and any animation clips after reload. Native-scene screenshots alone do not validate the export.
2. Capture neutral front/side/back/three-quarter screenshots and wireframe/topology evidence. Show actual orbit depth. Compare silhouette, facial warmth, chest V, head ratio and three-finger hands against the references at both a useful inspection size and measured representative widget sizes. State design deviations and unresolved multiview inconsistencies.
3. Check topology, shading seams, bad normals, visible intersections, duplicate/internal geometry, grounded feet, joint deformation, material consistency, texture references and missing resources. Document intentional topology choices; do not claim watertightness or production topology without testing it.
4. If animations exist, inspect each clip through a complete cycle after export/reload. Check loop seams, eye/eyelid behavior, joint limits, feet sliding, floating feet, self-intersections and hand/finger count. Report clips that fail or remain pending.
5. Measure the actual delivered asset: vertices/triangles, mesh count, material count, draw-call estimate with renderer assumptions, bone count, texture dimensions/bytes, GLB bytes, source bytes, load/decode time where measurable, and steady idle/animation frame-time/memory/CPU/GPU observations in the isolated viewer. Name hardware, renderer, viewport, DPR, measurement method and sample duration. Do not fabricate metrics or infer smoothness from one screenshot.
6. Compare available measurements with the current widget's actual baseline and proposed budgets. Mark unavailable baseline data explicitly. Present a practical integration assessment as a proposal only: the current WPF/SVG path has no demonstrated GLB loader, and adding a 3D runtime is a separate architectural/owner decision.

## Acceptance checklist and stop point

- [ ] Only 01-Vabes was modeled; other seven characters remain untouched references.
- [ ] Genuine coherent 3D geometry survives orbit, side/back inspection and GLB reload.
- [ ] Editable native mesh/scene source, GLB, textures and reproducible export instructions exist and agree.
- [ ] Round great-grey-owl mane, no pointed ear tufts, amber eyes, friendly face, white/graphite/gold palette and single front V are preserved.
- [ ] Chibi head target, three-digit hands, complete feet, readable broad armor and simplified feather clumps hold at review sizes.
- [ ] Separate optional props and controllable emissive materials are respected.
- [ ] Viewer inspection and topology evidence are reproducible and remain isolated from the app.
- [ ] Rig controls and every claimed exported clip are tested; pending parts are named explicitly.
- [ ] Export/reload, loops, planted feet, shading and intersections are checked with recorded results.
- [ ] Source/asset complexity and performance facts are measured with stated limits and environment.
- [ ] No integration, installs, paid service usage, identity/ID migration, deployment, jobs or restarts occurred without the corresponding authorization.

Give the owner a concise Russian review report with absolute clickable paths to the real deliverables, review images, measured results and remaining gaps. Distinguish source created, export validated, rig/clip validated, performance measured, and owner accepted. End at the owner review point. Do not infer acceptance, start the other seven, or integrate the pilot automatically.
