# Fix for sticker-rig (hello, thinking, well-done)

Your check.png third panels show two problems when parts rotate:
1. **Seams at the shoulders**: a dark gap/outline gash appears where `arm-*.png` meets the torso (hello: the waving arm at the shoulder and elbow; well-done: both raised arms). Fix: extend each arm layer 30-40px past the joint into the body as hoodie fabric with **no outline on the joint edge**, and paint the torso in `body.png` under the shoulder (solid hoodie, no outline, no dark line), so rotating ±15° shows only fabric.
2. **Ghost outlines**: faint light/dark outline arcs show behind the head and around the tail. `body.png` still contains the old silhouette outline where the head and tail used to cover it. Fix: remove those outline fragments from `body.png` (paint them over with the neighbouring fill or make them transparent where outside the body), and make `head.png` and `tail.png` carry their own full outline.

Keep everything else; the rest composite must still match the source pixel for pixel. Regenerate check.png with the same three panels, and update NOTES.md. Only write inside sticker-rig/.
