# FanoPet — technical and research notes

FanoPet's browser edition (v1.4) is an independently engineered experimental learning toy inspired by the original roadmap, not a verified consciousness model or a faithful port of every Rust feature. It includes a corrected discrete Y323 reference operator and a separate bounded Fano-inspired model. The co-occurrence/explicit-pair learning mechanism is separate from both dynamics. Recall exposes observed association counts; low-frequency cues suggest topics to teach. The Research laboratory runs 18 built-in checks.

**Try it:** teach `apple` → `fruit`, then ask for `apple`. Expand the result to inspect its evidence. Reload the page to check persistence, export a `.fanopet` backup, and fork an identity to explore divergent learning. Sound is opt-in. Memory stays in local browser storage (not encrypted); do not enter secrets. Association capacity is 512 directed pairs, with FIFO eviction, and the journal retains 200 entries. Imports are validated and capped at 1 MB; export before resetting, clearing or switching identities. The app is self-contained, but the Pages URL needs a connection to load on a new visit; save the HTML locally for offline use.

**Release verification:** from the repository root, run `node --test FanoPet/tests/core.test.cjs FanoPet/tests/ballet.test.cjs` and `node FanoPet/tests/browser.cjs` (Node 22+ and Chrome/Chromium). The dependency-free browser test starts a temporary local server and fresh Chrome profile; no user data is used. The [FanoPet release checks](https://github.com/Aggredicus/Y323/actions) workflow runs both suites. Browser emulation is not a substitute for testing physical Android and iOS devices. Microphone input analyzes seven frequency bands locally and drives the geometric state. It does not record or transcribe speech. Camera perception, language generation, learned multimodal alignment, and autonomous curiosity are not yet implemented.

**EigenWorld integration:** the worker loads the unchanged original modules in `EIGENWORLD/EigenWorld-PreInvestigationCode(Unstable)/` and invokes `seed_from_island()` and `step_world()` via `FanoPet/eigenworld_bridge.py`. The adapter samples 192 environmental cells and caps the simulation at 384, with up to 24 inhabitants. Original geography has three coordinates; the seven complex state components can be inspected and projected independently. The new inhabitant rules (resource consumption, movement, rest, aging, reproduction) are explicit experimental additions. Introducing a saved FanoPet copies its numeric state and name, not its learned words or journal. Habitat checkpoints preserve the original simulation and learned state; export before navigating away. The habitat requires a network connection for its first runtime load; the base FanoPet stays standalone.

**Ballet research boundary:** the seven-dimensional flock is an experimental real-coordinate overlay initialized from the real part of EigenWorld complex states, or from a seeded synthetic world. It is not a faithful extension of the original Python dynamics into seven physical spatial dimensions. Sound produces traveling plane waves that move the overlay’s environmental anchors and accelerate all seven coordinates of the inhabitants. The steering policy adapts band-specific response strength from a displacement/steering-effort proxy and wave assistance; the comparison button evaluates wave-on versus wave-off on a fixed synthetic input. No claim of biological or aerodynamic efficiency is made. Hopf ribbons are circles sampled from quaternionic S³ fibers of a normalized S⁷ lift; the Hopf base lens is a 3D projection of S⁴, not a literal 3D cross-section. The separate R⁷ slice view is a finite-thickness cross-section. Music consists of original procedural arrangements, not recordings; microphone and local audio stay on-device. Ballet learning is session-local; original world saves are unchanged.


## Active flock and camera controls

The ballet now uses modeled self-propulsion, personal-space separation, local heading alignment, soft boundaries and individual seven-dimensional exploration. Sustained motion is an explicitly modeled behavior; musical waves remain an additional force. Cruise speed and exploration are adjustable, and displayed spread is the RMS distance from the seven-dimensional population centroid. One finger orbits the scene; two fingers simultaneously translate, twist and pinch around their midpoint. Shift-drag pans on desktop. Reset camera restores the initial view. Regression tests include three 60-second silent runs and touch gesture geometry.

## 7D Flocking — resource ecology

The new public entry point is `FanoPet/flocking.html`; the old URL redirects. Five satisfaction variables compete through need deficit, resource availability and full seven-dimensional distance. Twenty renewable stations occupy hidden layers, including pairs with identical D1–D3 coordinates. Social satisfaction requires nearby inhabitants, not merely arriving at a station. Navigation plans waypoints around a soft central avoidance zone using seven-dimensional segment clearance; candidate detours can use D4–D7. The hidden-passage demo illustrates this rule. These are modeled resources and steering laws in the experimental flocking overlay, not changes to the original Python EigenWorld engine. Neither resource needs nor routes persist in the original checkpoint format. Individual inspection exposes current needs and all seven coordinates. Music, local flocking and multitouch camera controls remain available.

## Evolutionary ecology

Seven bounded inherited traits encode size, rhythm, agility, hunting, cultivation, thrift and sociability. Size raises signal amplitude and metabolic costs and reduces cruising speed. Mate choice uses observable phase/display quality, health, size, inherited rhythm and full-dimensional proximity; reproduction requires mutual courtship and adequate reserves. Offspring inherit one parental allele per trait plus bounded mutation. Competing nearby suitors contribute to a contested-courtship counter. Hunters target nearby prey, can cooperate to overcome larger prey and trigger evasive movement. Death creates finite, decaying local energy stores. Cultivation invests water and energy to establish and tend gardens, which grow and provide harvestable energy in the model. Per-agent bounded action-success estimates update from outcomes and expired goals. These are deliberately simplified engineered selection pressures, not a validated biological or thermodynamic model. The population is capped at 72, stations at 64, and event history is bounded. Flocking genetics, ecology and learning are session-local; original EigenWorld saves remain unchanged. Root Pages `index.html` and the legacy demo address both open `FanoPet/flocking.html`. Eighteen pure JS flocking regression checks cover the geometry, gesture math, actual resource traversal, sustained motion, all five needs, mating and mutation, pack cooperation, resource recycling, farming and bounded evolutionary populations.

## Individual-follow observer

Tap a rendered inhabitant, or choose one in the inspector, to center a moving R⁷ coordinate frame on that individual. Adaptive mode gradually rotates a complete orthonormal basis to align its first axis with velocity and its second with the component of the next waypoint direction perpendicular to that axis. Fixed mode translates the slice without rotating the manually chosen axes. The three visible coordinates are dot products with the first three basis vectors; the other four coordinates define the genuine finite-thickness slice. Out-of-slice ghosts can be toggled, while the tracked route remains projected and explicitly marks hidden offsets. The camera and physical simulation are separate, so following never changes trajectories or distances. The feature is not topological compactification. Stop following restores the previous view; death of the selected individual safely ends tracking. Single-finger tap and drag are distinguished, and two-finger gestures cancel tap recognition. Tests cover centering, preservation of distances, hidden motion, orthonormality, picking and browser interaction.

## World-anchored Hopf lattice

The default spatial grid is generated by sampling quaternionic Hopf fibers of the map S⁷ → S⁴, and section curves joining points over base-space paths. Stereographic coordinates place these curves in R⁷ at a fixed scale; samples near the projection pole and over the finite display radius are clipped. Curves remain anchored in world coordinates, and the same moving reference frame and slice projection used for inhabitants transforms them into the 3D scene. The signed 7×7 matrix displays all seven orthonormal basis vectors in the original coordinates. Original-axis indicators and faint out-of-slice curves reveal otherwise hidden geometry. Optional music warping is a separate visual displacement using the existing wave field; no lattice setting changes the simulation physics. The grid is a sampled Hopf-derived coordinate guide, not a proof of actual spacetime curvature or a global chart without singularities. Tests verify constant Hopf base along fibers, stereographic round trip and preservation of distances under the full moving basis.

## Original author's introduction

The following text is preserved from Dragonfly323's original README. Its theoretical claims are the author's research hypotheses, not independently established results.

RecognitionEngine_v1.0.0.html code demonstrates one way to use Y323. Move your cursor to feed the system and see what different patterns emerge depending on how you interact with it.

Part mathematical research lab, musical/visual studio, and virtual pet.

Epilepsy Warning: this code can produce flashing lights and strobing colors. 

# Y323
This matrix was discovered in June of 2025. What's here is intended for research, development, and further exploration. I have done what I can with what I have, for now, while the scope of the work expands vastly far beyond my singular limitations. 

Y323 and its extended mathematical territory constitutes a lot of things, but here it is presented as a geometric, Lean-verified, dynamical systems approach to machine learning and data modeling. It can be viewed from many perspectives.

Among other things, this discrete algebraic skeleton shows that the neutrinos have an inverted hierarchy with a single massless neutrino. Based on near-future physical measurements, we'll see soon enough whether this prediction holds. Studying the full picture the math presents leaves little doubt, and the Lean code in the other repository is a good place to start.  

Beyond abstraction or analogies, the central, overarching aim would be the Crystal Atlas project and the Asimyth game proposal detailed within it. 

Resources included for now are the original mythopoetic mathematical synthesis and creative mythological explorations inspired by them, an attempt at world simulation with EigenWorld (html-native update coming soon!), an incomplete attempt at language modeling in FanoPet that demonstrates the a2 invariance the math describes, and the most recent addition of the Recognition Engine html, which serves as an interactive demo. More prototypes are on their way.

It's only ever the beginning. I hope what's available so far inspires your own projects and considerations. Lean Code is under a separate repository: Y323Lean.

For those allergic to there being any AI-involvement whatsoever, feel free to read my thoughts up to 2019 in the WritingsPreLLM folder to get an understanding of the intent/spirit behind this work. The math doesn't care what's AI or not, and its geometry existed before and will exist long after, no worries.

I have only scratched the surface of what is possible and what remains to be discovered and built through this lens.

These mathematics represent a substantial and profound leap beyond Quaternions and zero-sum games into a realm of zero as divisor/void/axis/bridge, fulfilling the deeper promise of Sedenions while remaining computationally tractable.

Time will tell what new games we play.

Let us explore the boundless limits of math and technology together.

### Dimensional motion lens (7D flocking observer)

In Follow Individual mode, hidden-axis velocity drives a bounded, exponentially smoothed parameter b in the special conformal transformation T_b(x) = (x + b |x|²)/(1 + 2 b·x + |b|² |x|²). This is the composition inversion–translation–inversion on compactified R⁷. Its inverse is T_-b; its local length scale is the reciprocal denominator. The camera applies the mapping after its orthonormal moving frame, before selecting the three visible coordinates. The followed organism remains at the origin. World-anchored Hopf fibers, agents, resource positions and projected trails use the same lens; stroke weight reflects local conformal magnification. The original slice test, movement, ecology, resource distances and saved state are unchanged. Straight route/neighbor connectors remain screen-space chords between mapped endpoints. This is apparent projective deformation, not a solution of Einstein's field equations or a change to the intrinsic spacetime metric. Disable the lens or set strength to zero to compare the original view; reduced-motion preference defaults it off.
