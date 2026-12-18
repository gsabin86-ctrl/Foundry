# Foundry · Revision BF

[Play Foundry at CNC Toolbase](https://cnctoolbase.com/) · [Tool database](https://cnctoolbase.com/database/) · [Download the offline app](https://github.com/gsabin86-ctrl/Foundry/raw/refs/heads/main/Foundry.html)

Build and walk through a CNC machine shop in 3D. Try a work order from the first vendor delivery through inspection and shipping. See how adding machines changes the demand for air, power, people and coolant.

To restart the demo, click the shop name, choose **Reset demo** and confirm the shop shown. Foundry opens the original four machines with nine people and starter inventory, paused at **Day 1 · 00:00:00** at **1×**. Press **Play** when ready. Your other shops keep their progress. Use **Undo** before reloading to recover the prior demo floor, crew and production, or **Duplicate** before resetting to keep a permanent copy.

Open **Personnel → Office** to see planning, purchasing and shipping paperwork. Alex Lee covers all three in the demo. The estimated minutes of work per hour grow with active jobs, routing steps, incoming orders and shipping lots. Check a duty for another employee to share the load. Cross-trained staff wait for one continuous idle minute before leaving the floor for office work. Unfinished paperwork stays in the queue across shifts.

Click the **Mini Whoop** beside the coffee on the planner’s desk in Build or Walk. You can also launch it from **? → Fly Mini Whoop** in shops with a planning office. It lifts off facing the doorway. Hold **W** to fly out into the shop, then use **WASD** to move, **Space / Shift** to climb or descend, **Q / E** to turn and drag to look around. On a touchscreen, the left stick turns and changes altitude. The right stick moves the drone. Release the controls to hover. Press **H** for a clean view, **R** to relaunch or **Esc** to put it back on the desk. Flight runs in real time even if the shop is paused.

![A mill cutting a plate and a Swiss lathe turning the next part while its chip sack is exchanged](Workshop%20preview.png)

## OMAX 55100 abrasive waterjet

For a quick look, open **New shop → Creative → Waterjet · 55100 index wheel**, enter **200 A** and press **Play**. The operator is 40 seconds from completing the first part. Select the waterjet and choose **Watch cycle**. Use **Nozzle** for the cutting head, **Machine** for the whole table or **Full cycle** for loading and unloading. Jump to **Profile** to watch the teeth being cut.

To add one to your own shop, select **Waterjet → OMAX 55100**. Assign a machinist in **Personnel** and choose an index wheel, pump flange or link plate. Order 180 × 124 × 12 mm precut plate blanks in **Receiving**, then request staging. One blank makes one part. A staffed cart or conveyor connects the cell to final QC and packing. The 4.60 m machine width leaves room for up to four inline stations in a standard bay.

The toolpath pierces and cuts the holes before releasing the perimeter. Feed varies with alloy, hole size and corners. **Supply** tracks garnet, process water and scrap. The jet stops at the current cut if water or abrasive runs out. Top up the hopper or adjust shop water and the same plate resumes. The plate skeleton clears at pickup. Foundry records its scrap mass along with the slugs and kerf loss. It does not simulate a separate waste pickup or multi-part sheet nesting.

The model follows the OMAX 55100 sheet supplied for this project (MKT038 revision 3, July 2025). The table is 3.20 × 1.65 m with 2,540 × 1,390 mm XY travel, 203 mm motorized Z travel and a 180 ipm traverse limit. The sheet lists two different footprint depths, 8 ft 9 in and 2.44 m. Foundry uses the metric footprint of 4.60 × 2.44 m and height of 3.05 m.

The $245,000 price, 74 A and 4 SCFM loads, 100 lb hopper, $0.55/lb garnet, 1 gal/min water, 0.75 lb/min abrasive, feeds and piercing times are gameplay estimates. The catcher arrives filled. The simulation uses a rear-left dry home position and approximate clamp clearances. **Jog** and **MDI** position the dry head. **Program** runs the cut in practice without consuming shop supplies.

## Shop sounds

Press **Play** to start the shop. Use the speaker beside the view controls to set shop volume, or **M** to mute. The browser remembers the setting. The floor fades out when paused and the process viewer plays only its own machine.

Click a bar feeder and choose **Air knife demo** in **Stage material** or **View bar feeder**. Hold **Space** or **Hold to feed** to advance stock, then release. **Test cycle** runs a short jog, a short feed and a feed long enough to cross the loop point. Toggle **Machine idle** to compare the blast with the lathe running. The lesson pauses production and has its own volume setting.

The mix follows the camera in Build, Walk, Cinema and machine close-ups. The two idle recordings start at different offsets. The idle softens to a spindle hum during rotation. Finishing uses light turning, Swiss direct-to-size passes use regular turning, and roughing switches between light and heavy by pass depth. The air knife sounds while stock advances, including the fixed-head feeder's next-blank move. Mill exchanges use a separate one-shot. Milling uses the spindle hum until a slot-cut recording is available.

## Operate a machine

Open **Machine simulator** beside **Tool database** in the top bar. On smaller screens both buttons are in **Shop actions** (☰). The simulator starts with your selected machine or the first machine on the floor. An empty shop opens on a VF-2.

Use **Previous machine** and **Next machine** or open the machine list to jump directly to a setup. Shop machines appear first with their work orders, followed by all 19 library models grouped by type. You can try library models without buying them or placing them on the floor. You can also enter the same simulator from a work order or **Cycles** with **Operate mill**, **Operate lathe** or **Operate waterjet**.

Switching pauses a running program and keeps each machine’s practice position and MDI text for this visit. Use **Cycle start** to resume a held run. **Shop floor** ends the practice session and restores your previous view and clock settings. Practice uses no inventory, earns no money and adds no parts to a live order.

Try **MT-04 → Operate mill → Jog** in the demo. Select **B**, choose **10** and tap **+** to tilt the table. Select **C** and tap **+** to rotate it. Press **B** in the **Home** row to return only the tilt axis. If the table needs more clearance, home **Z** first.

| Setup | Axes on the panel |
| --- | --- |
| Waterjet | X and Y traverse the cutting head, Z raises and lowers the nozzle |
| Vertical mill | X and Y move the table, Z moves the spindle |
| Five-axis mill | X, Y and Z plus B tilt and C rotation, following the [Haas UMC axis layout](https://service.haascnc.com/sites/default/files/Locked/Manuals/Supplement/96-8250a_umc-750.pdf#page=18) |
| Swiss lathe | X1 and Y1 move the gang, Z1 feeds the sliding headstock, X2 moves the pickup slide, Y2 selects the back tool row and Z2 moves the sub-spindle |
| Turning center | X and Z move the upper turret. The twin adds lower turret X2 and Z2 and sub-spindle W |

**Program** runs the job’s simulated cutting sequence. **Cycle start** runs or resumes, **Feed hold** pauses motion and **Single block** stops after each move. Space toggles start and hold outside the editor. **Feed override** changes programmed feeds from 10% to 150%. Rapids, spindle speed and tool changes keep their own timing. **Reset** in Program restores a fresh blank and unlocks the manual modes.

**Jog** and **MDI** share the same dry positioning setup. Use the handwheel, scroll over it or tap **−** and **+**. Linear increments are in millimetres and B/C increments are in degrees. The Ø mark indicates diameter coordinates. **Spindle on** runs at a simulated 1,000 rpm. **Home** returns the chosen axis or all axes to their modeled references. **Return to start** restores the initial pose.

### Manual data input

Choose **MDI → Example → Check → Cycle start** for a short sequence specific to the selected machine. To try your own moves, enter one block per line. Check validates the entire sequence from the current position and selects the first invalid line. **Ctrl + Enter** also runs the input. **Reset** in MDI stops the spindle and cancels the remaining moves at the current position.

- Each run starts in absolute millimetres and rapid mode. Use `G0` and `G1` for rapid and linear moves, `G90` and `G91` for absolute and incremental positioning and `G20` and `G21` for inches and millimetres. F sets units per minute or degrees per minute for a purely rotary move.
- `G28` returns all axes. `G28 Z` returns just Z. For numbered slides use the full name when homing, such as `G28 Z2`. In a Swiss motion command, `Z2=5` selects the secondary slide and `Z5` selects the primary slide.
- S sets rpm. `M3` and `M4` select spindle direction, `M5` stops the spindle, `M0` pauses and `M2` or `M30` ends the sequence. Open **Commands & travel limits** to see available axes and ranges.

Manual moves leave the practice blank intact. These controls use a limited simulation dialect, virtual references and simplified travel checks. They cannot validate code for real equipment.

### Try the independent VF-2 simulator

Open **? → About & help → Open HaasSim** to use [HaasSim on CNC Toolbase](https://cnctoolbase.com/HaasSim/) in its own tab. [neka-nat](https://github.com/neka-nat) created the independent Haas VF-2 simulator. The CNC Toolbase page embeds the creator’s live deployment and includes links to the original site and source project.

On vertical mills, **Online VF-2** opens [neka-nat’s hosted simulator](https://haasvf2-web.vercel.app/) inside Foundry for a separate practice session. The [upstream project](https://github.com/neka-nat/haasvf2-web) provides the pendant, example NC programs, manual data input and offsets. Its menus are in Japanese and its control keys are in English. Use **Guide** in the top bar for a quick start. **Mill controls** closes the external session and returns to Foundry. Save any practice program you want to keep before leaving.

Foundry works offline. Only the online option contacts the simulator host. It opens the author’s site without a referrer or shop parameters. The two simulations do not exchange work orders, programs or production results. The online option depends on the author’s service. Both views are for virtual practice only.

## Select people and equipment on the floor

In Build or Walk, hover over a person to highlight them and see their name. Click or tap to open their personnel card and check their current task, time, pay and responsibilities. **All staff** returns to the team.

Select a rack, pallet, cart, truck or workstation to open its controls in place. Equipment that belongs to a cell or department opens the corresponding card. For example, a feeder opens staging for its machine and a scrap bin opens the chip yard. Use the view buttons when you want a closer look.

## Follow a work order

Select a machine and open **Work order**. After a cycle ends, each part counts in exactly one of three places.

- **On route** includes the pickup queue, the in-process inspection table, post-processing, tray and cart loads, conveyor travel and final QC. The number beside an active floor check is the part serial.
- **Held** counts parts diverted at inspection. These stay out of both customer and outside packing.
- **To packing**, **To assembly** or **To outside packing** counts accepted pieces handed off to that department. These totals include pieces that have since shipped.

Open the production clock to check the shop totals. **Flow** toggles floor markings. Turning off the markings keeps physical parts, occupied trays, loaded carts and cartons visible.

The demo's fourth cell makes five-axis plates. Switch to carts and watch the rail arm take a plate through grinding, coating and optical inspection. It lowers each accepted plate onto a separate spot on the deck. When converting a shop to carts, the cell's tender or bar loader gets the cart task. If neither exists, the cell's coolant attendant is the fallback. You can reassign the task in **Personnel**.

The simulation uses six pickup positions for Swiss cutoffs. Its separate discharge shelf fits 12 mill plates, 60 individual turned parts or four queued trays. When the shelf fills, the machine waits for room. At packing, the station shows three shelves of arriving work. The waiting count includes any overflow. Cartons and shipping pallets retain quantities by work order and lot.

## Configure a machine before buying

Click a machine in the library or drag it to a bay. On a phone, tap the machine card. **Duplicate** starts with the selected machine’s options. Pick a size, choose operator or automated tending and set chip handling, packing, coolant type and top-up. On lathes, choose hand loading or a gantry for the bar magazine. Automated cells can run outside staffed hours if their route and material supply allow it.

**Review purchase** shows the proposed bay, itemized price, projected shop loads and part time for the starting work order. **Edit options** goes back. **Cancel** leaves the floor, inventory and accounts untouched. **Confirm purchase** places the machine and fills its tank from shop supplies if available. Career checks cash before accepting the order. Creative shows the same equipment prices with unlimited funds.

### High-pressure coolant

Select **High-pressure coolant pump** during purchase or open an installed machine’s **Setup**, check the pump and choose **Apply setup**. **View pump** shows the rear skid, filter canister, twin gauges and tank connections. With a briquetter, the skid sits farther toward the feed side. The close-up cuts away the foreground sack stand. Turn on **Utilities** to trace the separate three-phase drop.

Game estimates are $12,500 and 12 A per pump. Through-spindle coolant on mills and through-tool coolant on lathes raise drill and pilot feed by 10%. External jets raise lathe rough-turning and parting feed by 5%. The program recalculates time for those strokes. Finishing, end milling, rapid travel, tool exchanges and part handling keep their original rates. The pump recirculates the machine’s existing coolant. Older saves start with standard coolant on every machine.

## Follow the shop forklift

Every new career starts with one forklift, **FL-01**, in the marked parking bay by the chip-yard door. **Follow forklift** finds it even with Flow off. In a staffed shop the driver walks to the cab and climbs in. Unloading, scrap runs and shipping share this vehicle. If a trip loses its driver, the forklift waits with its load until someone can board. The autonomous version runs without a driver. The empty parking space opens up in Walk while the truck is away.

## Watch an in-process inspection

Every line has a granite inspection table at its outfeed, including unstaffed lines in existing shops. Select the table to see sample progress and staffing. Use **Assign inspector** or **Edit coverage** to open that cell’s inspection duty in **Personnel**. Select a worker, check the duty and save. A worker with all future duties can already cover new lines. Open **Final QC → Rounds** to see the floor inspector or a covered station. Each IPQC table has a pink granite surface plate, a steel frame on casters and leveling feet, a digital height gauge, a dial indicator and hand tools. The inspector checks the sample on the center locator with calipers. The table faces the inspector in both cart and conveyor layouts. Sampling follows the existing lot schedule.

A machinist assigned to tend and inspect the same cell compares the walk to the cell’s own granite plate with the walk to the outfeed inspection bench. The shorter accessible route wins. Dedicated inspectors use the outfeed bench. On direct trips to the cell plate, the machinist carries the sample to the locator. The 25-second check starts on arrival. The fixed jaw seats first and the thumbwheel closes the slider to the measured width. The digital reading follows the opening in millimetres.

## Follow an individual part

Start **My shops → New shop → Creative → Swiss sleeves** and enter **200 A**. Press **Play** to see the next sleeve come off the Swiss, go through the CMM and deburring, then fill the last of 16 pockets. Use **Watch tray** on the work order to follow it again. Select **Route** and use the eye by a station for a closer view of the handoff.

The 3D models use one metre per 1,000 drawing millimetres. The camera moves closer for inspection. The locating hardware stays at the station. For a failed inline inspection, the handler deposits the loose part into a separate red hold tray beside the gauge. Full hold trays are exchanged when the next reject arrives. Held totals cover the whole lot.

For a comparison, choose **Mill cart · operator** or **Mill cart · robot** in the same menu. Both start with 11 plates on the deck and a twelfth at optical inspection. Press **Play** to load that last plate and send the cart to final QC. For the reject path, choose **Swiss sleeves → Route → Fail next inspection** before pressing Play.

## Move parts between departments

Choose **My shops → New shop → Creative → Shop carts · mill to final QC**. Enter 350 A and create the shop. Press Play to watch Maya push three deburred plates from VM-03 to the inspection room. **Cinema → Machinist** follows a named employee. The offline example is **Shop carts.foundry.json**.

Inside a mill cell, the operator or rail robot carries each loose workpiece between stations and places it on the cart after the last operation. The default trip size uses the deck layout, spacing and weight limit, up to 12 pieces. A robot at a mill without any downstream stations can load the cart directly. While the cart is at final QC, only the part being checked leaves its slot. A customer order goes to final QC, then packing or an assembly hold. An outsourced order goes directly to outside packing. The empty cart returns to its own cell.

- In **Shop utilities → Part transport**, check the pickup queue, load, destination, deliveries and crew time. Set **Parts / trip** for mills and turning centers. A Swiss cart carries one separated tray or bin. When cutting ends, the last short batch waits for the remaining pieces to finish their in-cell steps.
- In **Personnel**, check **Push shop cart** for each cell an employee covers. A machinist can push their own cart or share the work with a floater. The trip and empty return count as work. The walk to the handle counts as walking. Loads wait when the handler is busy or off shift. A full exit can eventually hold up production.
- New careers and empty Creative shops start with carts. Existing saves and the original demo keep their conveyors. To try the upgrade, select **Conveyors** in Part transport. Fixed runs automate deliveries and close some walking shortcuts. Local outfeeds, chip conveyors and packing equipment stay in place.
- The game prices a cart at $450 per cell and the conveyor system at $48,000 plus $12,000 per cell. Career credits 60% of equipment replaced. Existing belts from earlier versions have no resale value. Creative switches are free. Routes follow marked aisles, with a shared delivery point at QC. Catwalk construction and dynamic collision avoidance are outside the current simulation.

## Share a shift across cells

In **Shop utilities → Personnel**, select a name and check the responsibilities that person can cover. To let the inspector help with boxes, select Jordan, leave **Final QC** checked, then check **Customer packing** under VM-03. Choose **Save team**. When another qualified packer is there, Jordan can stay in the lab. If Jordan is away, work waits for a qualified employee to arrive.

- **All areas** filters the list by cell. **Assign all** checks that group. A cell can have separate people for tending, bar loading, coolant service, in-process inspection, each manual finishing step and customer packing. Only installed manual jobs appear.
- Shop duties include the forklift, bandsaw, final QC, packing for outside processing and manual lot staging. Switch the equipment to manual to make a staffed post available. Receiving, scrap and shipping share the forklift and its driver.
- **All tasks, including future cells** keeps one employee qualified as the floor changes. Choose **Shift options → One-person shift** to keep only the selected employee and give them all duties. Review payroll before saving. New Career and empty Creative shops begin with one generalist at $28 per hour.
- Each person has one hourly rate, even if several tasks are checked. The roster repeats for each scheduled shift. **Staff & costs** manages shift hours and equipment. A manual station without an assigned person can wait indefinitely.
- The timing strip shows work, walking and paid idle time. Watching a running machine counts as available idle time. The time beside a task is that employee’s work on it. Wait measures how long the task needed someone and nobody was there. Different jobs can wait at the same time. **Shift options → Reset time records** starts a fresh comparison without changing payroll or production.
- A staffed mill has a 12-place blank cart beside the door. The forklift delivers to the existing shuttle. The cart shows the current lot and remaining blanks. The pallet fills from back to front in four rows of three. The operator or robot lifts one blank from its own spot, leaving the others in place. In **Watch cycle**, the full cycle camera follows the operator from the cart to the vise. Choose **Watch operator** for a fixed view of the whole route. With the first station open, the operator carries a finished part straight there from the vise. A reserved sample or occupied station still requires a separate handoff. Automatic inspection begins as soon as the operator’s hands clear the fixture. With room at the exit, the operator loads the next blank or indexes a staged pallet before taking another trip. During the enclosed cut they can carry earlier parts, work a staffed post or cover other checked duties. They check the time to walk, transfer the part and return before taking another in-cell trip. They can walk directly to an upcoming pickup or wait for a short automatic operation. **Personnel** shows the remaining wait. A blocked output belt leaves the next part at the station until there is room. A mill waits with the part clamped if the operator is still busy when the cut ends. The simulation reserves the first 15.6 seconds at a manual mill for loading and starting. It reserves the first second of each Swiss and turning cycle for the operator to start the program.
- People finish the current operation before walking to the next call. Longer waits get priority among eligible jobs. Workers follow predefined aisles at a nominal 1.35 m/s. Manual oil service takes 60 seconds and checking and topping up a mixed tank takes 90 seconds. These are simulation assumptions. People and vehicles do not dynamically avoid each other.

## Check the live shift

Choose **Shift** beside the production count, or tap the person icon at the top right of the shop floor on a phone. The clock keeps its current speed. The panel lists each worker once and shows their task, walking time, idle location or off-shift status.

The waiting list connects each request to its cell and shows who can answer it. If VM-03 needs blanks and the only saw operator is covering another station, you can see both tasks. Select a wait to review the assignment or the material request. Select **Edit team** to change coverage. A staffing wait also appears in the affected machine’s **Work order** tab.

## Shop floor and offices

The floor normally shows worn concrete, safety lines and small cell IDs. Turn on **Flow** for routing arrows and floor labels. **Cinema** hides planning overlays during filming and restores your Build settings when you leave. Select **Front office** for a pass along the desks or **Overhead** for both truck lanes.

The demo has three private offices along the southeast wall. Click a desk to see responsibilities and the paperwork queue. The men's room has three stalls and two urinals. The women's room has a private toilet and sink. **Staff & costs** controls how many people share each restroom. Smaller buildings can share desks and use a single restroom. Without a desk, paperwork waits. Unfinished paperwork uses staff time when someone takes it on and does not block production or shipping.

## Meet the demo shift

Open **Shop utilities → Personnel** to see everyone assigned to the current shift. Select a name to see the work they cover or change their pay. The starter workshop repeats this crew on its two 12-hour shifts.

| Person | Responsibility |
| --- | --- |
| Maya Chen | Vertical mill VM-03, with backup saw coverage |
| Luis Ruiz | Both Swiss magazines, oil top-ups and Swiss inspection rounds |
| Jordan Reed | Final QC in the inspection room |
| Kai Patel | One forklift for receiving, deliveries, scrap and shipping |
| Renee Brooks | Outside-processing packing and customer packing backup |
| Victor Hayes | CNC bandsaw, with backup mill coverage |
| Nia Walker | Customer packing and outside-processing backup |
| Devin Kim | In-process inspection and relief across the floor except forklift driving |
| Alex Lee | Production planning, purchasing, shipping and accounts |

The five-axis mill, automated packing benches and demo finishing steps use automation. Follow a named worker in **Cinema → Machinist**. Off-shift employees leave the floor.

Both mills start with a working tray, a pallet on the dock and cut blanks at the saw. Receiving has orders for the rest of the flat bar. Auto-staging calls the forklift when a machine runs low. The forklift can pull a partial load of matching stock while a vendor order is still open.

Select a machine to see its material status at the top of the work order. When the machine runs out, click the label over its bay for the next step. **Stage material** requests stock already on hand. **Receiving** opens the matching vendor order. **Personnel** highlights the duty that needs coverage. A worker walking over or a forklift completing a trip can take time even in a fully staffed shop.

The starter workshop starts timing automatically. Existing customized teams, imported shops and other scenario presets keep their original staffing until you select **Save team** in Personnel. This converts the existing paid positions and starts the timers. To try a separate demo, choose **My shops → New shop → Creative → Example production line**.

## Move around the shop on a touchscreen

In **Build**, drag with one finger to orbit. Drag two fingers together to pan across the floor, or spread and pinch them to zoom around their midpoint. You can pan and zoom in the same gesture. These gestures also work in **Watch cycle**.

For one-handed use in Build, tap **Pan** (the four arrows beside the plan view button) and drag with one finger. Tap a machine to inspect it as usual. Tap **Pan** again to return to orbit. In **Walk**, dragging still turns your head.

## Watch continuous production in Build

Select a running machine and open **Work order → Machine timing**. The live strip shows the current operation and elapsed time. Watch it roll over as the part count increases. You can zoom in through the enclosure window and leave the shop running. **Watch cycle** is a separate replay that pauses the shop.

The simulated machine reports its timing to the order. Choosing a different machine size, workpiece or alloy recalculates the program. The quantity determines how many times it repeats. The work order has no cycle length setting.

| Timing on the VF-2 cover plate | Seconds | What it measures |
| --- | ---: | --- |
| Cutting | 32.58 | Tool in contact with material |
| Other moves | 15.50 | Approach, positioning, tool changes and retracts |
| Handling | 30.49 | Loading the vise, unloading and returning for stock |
| **Part to part** | **78.58** | Time between completions with a continuous supply of blanks |

Foundry uses full precision for motion and production. Rounding affects the display only. Older shops keep their stock and counts. A saved machine in the extra wait at the end of an old order advances to its unload or the next cutoff. The second and subsequent parts run from the same program as the first.

### Follow a chip pickup

In a fresh **Main workshop**, select **SL-01** and open **Chips**. The first sleeve finishes 18 seconds after opening. Its briquette sack fills while the shared forklift is busy. The conveyor and press pause and the next part starts. With **Chips** visible on the floor, look below the cutting tools to see the shavings collect.

In this example the seventh sleeve finishes before pickup, leaving 100 g in the pan. The replacement sack takes that material in about two seconds. The same logic applies when a tipping hopper is away or waiting for bin space. The **Inside machine** count tracks loose chips under their original alloy.

The simulation adds chip weight when a part finishes. The conveyor clears a backlog at an illustrative 3 kg/min. The visible curls represent the buildup approximately and there is no modeled pan overflow limit. Stopping for stock, staff, coolant, a full part pickup rack or a machine interlock still affects production.

## Automate part of a cell

Open **My shops → New shop → Creative → Mixed automation · Swiss & mills**, enter **350 A** for the sample and press **Play**. Use **Cells** and the arrows to compare the three lines. The example is also in `Mixed automation.foundry.json` in the offline package.

- **Swiss lathe** — Choose **Work order → Watch bar loader**. A three-gripper gantry lifts one 12-foot bar from the waist rack into an open magazine slot. At the other end, one rail robot takes a pin through an optical check and a wash before filling the last pocket of a 25-pin tray.
- **Vertical mill** — One arm tends the vise. A second travels between deburring and optical inspection. Select the mill, open **Route** and click the station name to replay **Load station**, **Process** or **Inspect**, and **Return part**.
- **Five-axis mill** — An operator tends the vise, grinding is staffed and a robot loads the inline CMM. Turn individual finishing steps on or off for staffing in **Route**.

On a Swiss lathe or turning center, choose **Setup → Bar magazine loading**. Hand loading is the default. The optional gantry works independently of machine tending. The forklift still delivers to the waist rack, and the loader waits for the forklift to clear. It stops when the magazine is full, staged stock runs out or the order has enough material. Eligible lights-out cells can top off overnight. Switching loaders during a lift returns the bar to its rack position.

On a vertical or five-axis mill, choose **Setup → Post-process handling**. **Match machine tending** adds a process robot to an automated mill with at least one automatic finishing or inline inspection step. **Rail robot** also works with a human at the vise. **Hand transfer** calls for an operator between stations. On a robot-tended mill, assign **In-cell part handling** in Personnel. A staffed station still needs its operator.

Yellow mesh follows the travel of the tray and process robots. The bar feeder remains accessible. Open a gate in **Cells** to hold the bay, then close it and choose **Restart**. The Swiss headstock cover has its own control. The cycle viewer cuts away the near screens for a clear view.

| Optional equipment | Career purchase | Three-phase load | Air | Simulated transfer |
| --- | ---: | ---: | ---: | --- |
| Bar loading gantry | $18,000 | 5 A | 1 SCFM | 10 s per bar, compared with 20 s by hand |
| Mill process robot | $28,000 | 8 A | 1 SCFM | 2.45 s to load and 2.45 s to return, plus travel and station time |

These values are game assumptions. The equipment and guard layouts illustrate workflow and space use. They are unsuitable for machine installation or safety planning.

## Watch the shift change

In **My shops → New shop → Creative**, choose **Lights out · 6 seconds to closing**, enter **400 A** for this example and press **Play**. The example starts paused at 07:59:54. Watch the last staffed shift end in Build, Walk or Cinema.

- At 08:00 the crew leaves and the room lights fade. The vertical mill goes dark with its work in progress. One Swiss is turning under green. The other is waiting for stock under amber. The five-axis cell runs its automated route while supplies last.
- Click **Lights out** beside the clock and choose **Next shift**. At 00:00 on day two the room lights come on. The mill operator returns and the spindle warms up with the tool clear of the work. The clock and work order show the time remaining.
- At 00:15 the interrupted job can resume. Use **End of spindle warm-up** in the clock to skip the wait. A jump affects all shop activity and keeps your chosen playback speed.

For an existing shop, open **Staff & costs** and choose your shifts. The shop clock counts from 00:00 at the start of the working day. Day one starts ready. After a scheduled overnight stop the first 15 staffed minutes go to warm-up, leaving up to 7 hours 45 minutes of cutting time in an eight-hour day. The warm-up is an illustrative no-load spindle cycle shared by all four machine types. Partial jobs keep their progress and consume no cutting stock during the pause. Staffed positions receive their normal shift pay.

An automated machine can run overnight when lights-out operation is enabled and every finishing step is automated. It still needs material, coolant and available space for finished parts. Staffed tasks wait for the next crew. A 24-hour schedule keeps the room lit between shifts. The separate **Watch cycle** preview uses inspection lighting and pauses the shop.

## Follow a Swiss order

Open **My shops → New shop → Creative**. Choose a starting floor, enter **200 A** for the example and press **Play**. Each example starts two seconds before the next cutoff.

| Starting floor | At the Swiss | Next operations |
| --- | --- | --- |
| Swiss sleeves | 15 of 16 stainless sleeves | Rail robot, CMM and deburring |
| Swiss trays | 24 of 25 brass pins | Rail robot, optical check and wash |
| Swiss bins | 24 of 25 brass pins | Operator, optical check, wash and divided bin |

Select a Swiss machine and choose **Watch tray** or **Watch bin** to follow the load. Drag, zoom or press **Esc** to stop following it. **Setup → Tending** switches the cell between attended and automated. Staffed finishing stations keep their own workers.

- **One robot per automated Swiss tray line** rides the linear rail alongside the rollers. It brings each new cutoff through the local operations, places it in the good or hold tray and returns to the machine. New cutoffs wait in six separate pickup slots. A full rack pauses the Swiss until a slot opens. A staffed station along the rail loads from the opposite side.
- **An attended cell** needs a Swiss operator. The operator carries each part to the local stations and places it in a separate molded well. The named crew system reserves that worker for the handoff, including the last bin of the order.
- **Edit work order** sets the transfer quantity. The automated insert uses an 80 mm square working area with 8 mm of gripper clearance added to the largest finished diameter. Parts stand upright. The simulation fits five Ø6 mm pins or four Ø12 mm sleeves or bushings across each row. Those dimensions are game assumptions. The hand bin has 25 wells. Choose a smaller batch if needed or enter 1 for individual transfers.
- **The last load leaves short**. A 28-pin job sends 25 and 3 to the same packing lot. Carton weight, volume and quantity limits still apply independently. The trays can share a carton or fill several cartons. Running out of stock midway through an unfinished order leaves the open tray in place.

The machine counts every cutoff. Each cutoff has its own transfer and processing times. The good tray count advances when the handoff finishes. Held pieces are excluded from the packing count. Accepted Swiss parts enter the packing or final-release queue at the physical handoff. Customer orders still incur the per-piece final QC service time. The downstream QC room and packing equipment remain independent of the cell robot.

Loads queue at merges and final QC. Saving preserves the pickup queue, robot travel and parts in transit. Hiding **Flow** leaves the simulation running and the parts visible. Cycle previews pause live traffic and use a separate sample. Removing a machine, changing lots or changing shipping destinations closes out remaining work under the old order.

## Present and film a shop

Use the panel icon beside Foundry or **Ctrl+B** (**⌘B** on Mac) to fold the library away. Your browser remembers the setting. In Build, Walk, Cinema or a cycle preview, **H** or the eye button hides the controls. Tap the scene, press **H** again or press **Esc** to bring them back.

Choose **Cinema** beside Build and Walk. The automatic tour visits receiving, the production lines, inspection, packing, the front office and dispatch. The available shots follow the installed equipment. Select a machine before entering Cinema to start on its line.

- Choose **Follow line** and a machine to trace its lane. Pick an overhead shot, an aisle pass, a close-up, the forklift or a named machinist from the shot menu. Choosing a shot loops it. **Auto tour** resumes the sequence.
- Use the arrows to change shots and **Space** to pause camera motion. Drag the timeline to frame a shot. The **0.5× / 1× / 2×** control changes camera speed only. **Shop paused** resumes production at the existing multiplier. You can tour a frozen floor or leave the shop running with the camera still.
- On supported browsers, **Record** captures the rendered shop and camera transitions with the machine sounds you hear. Mute before recording for a silent video. The recording uses only Foundry’s own audio and never accesses the microphone. Browsers with video-only encoding can still save a silent tour. **Stop** or leave Cinema to download the clip locally as MP4 or WebM. The frame size is set when recording starts, up to 1920 × 1080 in landscape. Keep the tab visible and allow memory for the clip until download. Smoothness depends on the device.

## Share a machinist between stations

Try **New shop → Creative → Shared crew**, enter **200 A**, and create the shop. Choose **Cinema → Machinist → Taylor Reed**, then click **Shop paused**. About seven seconds later Taylor finishes a blank and walks to VM-01. Maya Chen stays at SL-02. Watch the saw queue while Taylor tends the mill.

Save the team in **Personnel** to try different coverage. Give Taylor the saw only, then add VM-01 and compare how long the mill waits for attention. Use **Hire** to try a second person on the same set of jobs. One checked task creates a dedicated role. A person with several checked tasks can move between them.

## Watch a Swiss lathe turn in sections

On the starting floor, open **Cycles** and pick **SL-01 · Swiss lathe · Sensor sleeve**. Choose **View gang** and switch between **Rough OD** and **Finish OD**. T03 carries a broad 55° roughing insert. Y1 indexes to T04, a 35° finish profiler. Each of the sleeve’s three sections gets a single rough pass leaving 0.12 mm radially and a finish pass while the guide still grips full-diameter bar. It then advances to the next section. Use **Section 2** or **Section 3** to jump ahead. The readout tracks how much full-size stock remains in the guide as the bar returns and feeds forward again.

For comparison, select **SL-02 · Instrument pin → Finish OD**. The brass pin goes straight to size in one continuous profile. The amount to remove and the material determine whether the insert can finish the profile in a single pass. A conventional turning center uses the chuck for support and roughs the full profile before finishing.

| Example in Foundry | OD strategy | Complete cycle at 1× |
| --- | --- | ---: |
| 32 mm Swiss · AS-102 · 303 stainless | Three sections over 25 mm | 39.64 s |
| 32 mm Swiss · AS-118 · C360 brass | One pass over 24 mm | 9.99 s |
| 32 mm Swiss · AS-121 · titanium | Two sections over 16 mm, then back work after cutoff | 75.46 s |
| 8-inch turning center · AT-214 · 303 stainless | Two rough passes and a finish pass | 77.35 s |
| 8-inch twin · AT-214 · 303 stainless | Same front profile, pickup, transfer and rear chamfer | 86.32 s |

The simulation assumes a 19 mm guide land and limits each repeated cut to 10 mm of axial travel. This leaves at least 9 mm supported even without counting the gap to the insert. The strategy follows [Cutting Tool Engineering’s discussion of Swiss turning](https://ctemag.com/articles/swiss-army-knife/). The return limit and the material-specific thresholds for a single pass are gameplay assumptions.

## Read turning feeds and rapids

The tool readout shows feed in **inches per revolution**. Multiply by spindle rpm to get inches per minute. For example, the sleeve starts roughing at 0.0032 in/rev and 2,979 rpm, or 9.53 ipm. Each pass uses a fixed rpm derived from the operation, diameter, alloy and spindle limit. Surface speed changes along the contour. The preview also shows radial depth and estimated removal rate. See [Sandvik’s turning formulas](https://cdn.sandvik.coromant.com/files/sitecollectiondocuments/services/metal-cutting-e-learning/formulas-and-definitions/formulas-and-deinitions-for-turning-inch-enu.pdf#page=1) and [Kyocera’s small-part tooling examples](https://www.kyoceraprecisiontools.com/indexable/pdf/JCT-Series_Coolant-Through_Holders_for_Small_Parts_Machining.pdf#page=17).

Choose **Rapid** to compare the moving axis with its speed limit. The 20 and 32 mm Swiss examples use 35 m/min (1,378 ipm) for Z1, based on the [Star SR-20R IV](https://star-m.jp/eng/products/lathe/swiss_type/sr-20r_iv.html) and [SR-32JIII](https://star-m.jp/eng/products/lathe/swiss_type/sr-32j_iii.html). The 8-inch turning center uses 945 ipm on X and Z, based on the [Haas ST-20](https://legacy-aem.haascnc.com/machines/lathes/st/models/standard/st-20.html). Short moves can finish accelerating and start braking before reaching full rapid. Acceleration, spindle ramp times and insert loads are illustrative.

## Watch an operator through a complete cycle

Open **Cycles → VM-03 · Operator · Full cycle**, then choose **Watch operator**. The camera stays in the aisle as the operator carries a blank to the vise, closes the doors, starts the cycle and steps over to the window. Use **Follow part** to return to the moving camera. **Unload** jumps to the end of the cut. **Watch robot** gives the same fixed view at automated mills.

A mill's loading and unloading sequence takes about 30.5 seconds in total. The operator walks at the same pace regardless of the length of the program and watches the machine while it cuts. The full-cycle viewer can continue downstream past the end of the machine cycle to show where the part goes.

## Choose a machine size

Choose the size in the purchase dialog. On desktop you can also preselect it under the machine name. To change an installed machine, choose **Setup → Machine size**. The enclosure, operator position, outfeed, guarding, power and air drops follow the selected size. **Clearances** shows the revised service space within the same 20 ft lane. In Career, changing size trades in the old machine at 60% of its catalogue price.

| Family | Size choices | Work order fit |
| --- | --- | --- |
| Swiss | 8, 12, 20, 32 or 38 mm | Maximum round stock diameter. The 8 and 12 mm machines start on the Ø6.35 mm pin. The sleeve and bushing need Ø12.7 mm stock. |
| Turning center | 6, 8 or 10 inch single spindle, or 8 inch twin | Set the jaw range under **Setup**. Bar stock must fit both the jaws and the spindle passage. |
| Vertical mill | VF-1 through VF-6 classes | Check the blank against X, Y and Z travel. These programs use three axes. |
| Five-axis mill | UMC-500, UMC-750 or UMC-1000 classes | Check the blank against linear travel. Existing programs index the trunnion between cuts. |

Mill travel references come from the Haas [VF range comparison](https://legacy-aem.haascnc.com/content/dam/haascnc/assets/sales-and-marketing/public/machines/vertical-mills/vf/2026-07-VF-4Pager-39-4139.pdf#page=3) and [UMC model guide](https://haascnc.com/content/dam/haascnc/assets/printdocuments/21.05_us_modelguide.pdf#page=2). These are generic size classes. Enclosure dimensions, jaw ranges, prices, air and electrical loads are gameplay estimates. The fit check omits fixture interference and the rotary sweep of a tilted part.

## Read a cutting cycle

Select **VM-03 → Watch cycle → Cutaway** on the example line. Use **Rapid**, **Rough**, **Finish** and **Drill** to compare operations. The cutaway covers the machine program. **Full cycle** includes loading, unloading and the rest of the route. The 1× clock is the same in both views.

- **Rapid** shows the current speed of the fastest linear axis and its limit in inches per minute. Long moves reach the limit. Short moves brake earlier. B/C indexing has a separate angular speed.
- **Rough** shows the actual tool, spindle rpm, programmed feed, axial depth per pass, width and estimated removal in cubic inches per minute. Slotting uses the full cutter width. The model accounts for entry and the overlap as a channel closes.
- **Finish** takes the last 0.35 mm off the floor. **Drill** shows the drill feed and depth on Z.
- In **Walk**, stand to the left of a vertical or five-axis mill and look up through the plexiglass. The numbered face of the 30-pocket carousel faces the aisle. Its drive faces the spindle. **Cycles → Exterior → View magazine** takes you to the same side and cues the first tool selection.
- Choose **Cutaway → Watch changer** for a view inside the compartment. **View handoff** looks up at the shutter and both holders. Switch back with **View carousel** without losing your place. Slow the preview to 0.25×, pause or scrub to follow the motion.
- The magazine indexes while the mill cuts. The head rapids to Z home and comes down 25 mm to the change position. A shutter opens in the divider and the selected pocket tips down into the machining area. The arm grips both holders, pulls them down 64 mm, turns 180° and seats both tools. Once the arm clears, the pocket pivots up with the old tool. The shutter closes before the carousel indexes again.
- The two-tool jobs alternate matching cutter sets A and B. On the first part, pocket 05 delivers drill T02-A and takes back end mill T01-A. Pocket 15 then presents end mill T01-B for the next part. The highlighted pockets and tool IDs follow the actual holders. The other 27 positions represent stored tools.
- The example mills use a generic 40-taper mechanism inspired by the [Haas 30+1 side-mount changer](https://www.haascnc.com/productivity/tool-changer/smtc-30-40t.html). The 180° swing takes 0.50 s within a 2.80 s exchange. The VF-2 example reaches 468 mm above stock at home and exchanges at 443 mm. Including the rapids, the last milling cut to first drilling cut takes about 5.42 s. Clearances and motion timings are simulation values.

The AM-304 in 6061 starts with a 12 mm three-flute end mill at 8,100 rpm. The first 4.65 mm pass runs at 73.47 ipm, about 6.35 in³/min at full engagement. With handling, the VF-2 class completes one plate in 78.58 seconds. The program ends on the final rapid move back to datum.

| Mill class | Simulated XYZ rapid | Reference |
| --- | ---: | --- |
| VF-1 through VF-4 | 1,000 ipm | [Haas VF-2](https://legacy-aem.haascnc.com/mx/machines/vertical-mills/vf-series/models/small/vf-2.html) and [VF-4](https://legacy-aem.haascnc.com/content/haascnc/en/machines/vertical-mills/vf-series/models/medium/vf-4.html) |
| VF-5 | 710 ipm | [Haas VF-5/40](https://legacy-aem.haascnc.com/content/haascnc/en/machines/vertical-mills/vf-series/models/medium/vf-5-40.html) |
| VF-6 | 600 ipm | [Haas VF-6/40](https://www.haascnc.com/machines/vertical-mills/vf-series/models/large/vf-6-40.html) |
| UMC-500 through UMC-1000 | 900 ipm | [Haas UMC-750](https://legacy-aem.haascnc.com/content/haascnc/en/machines/vertical-mills/universal-machine/models/umc-750.html) |

Feed estimates use the [Harvey Performance milling equations](https://www.harveyperformance.com/in-the-loupe/speeds-and-feeds-101/) and interpolate slotting chip loads from the [H45AL-3](https://harveyperformance.widen.net/content/m7m2yi6qcz/pdf/SF_H45AL-3.pdf?u=d9orjt) and [HSV-4](https://harveyperformance.widen.net/content/zqprvdikb6/pdf/SF_HSV-4.pdf?u=d9orjt) tables. Drilling draws on the [Titan general-purpose carbide drill chart](https://harveyperformance.widen.net/content/dwbivm76w5/pdf/Titan_SF_GeneralPurposeDrills.pdf?u=d9orjt). The game assumes 4 m/s² linear acceleration, a common 8,100 rpm spindle limit and simplified entry, indexing and finish passes. These values are for simulation only.

At the vendor flatbed the driver stops outside the trailer. The forks enter at deck height and lift the stock before withdrawing. On outbound visits the driver uses extending forks to reach the load, then retracts before turning. Older saved trips preserve their pickup and placement status.

## Control shop time

At **1×**, one second in the shop takes one real second. The bottom-left clock shows hours, minutes and seconds. The same pace applies while the forklift drives or parks, a flatbed loads, or you zoom in on a saw, bar feeder or packing bench.

- Click the multiplier to cycle through **1× → 2× → 4× → 1×**. Each shop remembers its last setting.
- **Pause** holds production. You can follow the forklift or change your view while paused. Press **Play** when ready. Hidden tabs resume without catching up.
- Click the clock and choose **Advance time** for a one-time jump of an hour, a shift or a day. On shorter schedules you can also jump to closing, the next shift or the end of warm-up when available. The running speed stays the same.
- Saved trips from earlier versions keep their progress and cargo.

## Walk up to a Swiss machine

Select a Swiss lathe and choose **Walk here** to start at the window. The enclosure is 2.28 m tall, with a larger opening, two interior lights and higher controls. The cutting axis stays aligned with the bar magazine. The production screen now sits higher on the north wall. Select the good-part count in Build for a close-up.

On a Swiss work order, choose **Open headstock door**. In Walk you can tap the physical door or use the nearby button. Opening the door holds that cell. Close it and choose **Restart after service**. An open door or pending restart is saved with the shop. To see the Z1 slide moving behind the cover, use **Watch cycle → Exterior → Open headstock door**. Preview controls leave the live door and work order alone.

## Choose a compressor and review electrical service

In **Shop utilities → Compressed air**, pick a unit by its delivery in SCFM at 100 psi. The motor rating, delivered flow and three-phase load belong to that unit. The summary shows how it would affect both air and power. If you are short on air, the suggested compressor is the smallest listed unit that covers the running cells and any reserve. **Apply compressor** installs it. Older shops keep their saved ratings and reserve until you choose a replacement. The reserve carries over.

In **Power**, the electrician compares the installed service with the simulated load. The panel shows the shortfall and fills in the smallest whole-amp total that covers each overloaded service, plus any missing single-phase drops. It leaves existing spare capacity alone. Adjust the proposal if you want extra room, review the price, then apply to book the work. The package ratings and service recommendations are game estimates.

## Trace power and air

Choose **Utilities** above the floor. **Panel** shows the breakers, incoming riser, service ratings and connected loads. **Service** shows the outside pole, service line and meter. Both views are also under **Drops**. The three filters show amber three-phase power (3φ), violet single-phase power (1φ) and blue compressed air. Choose a filter again or **All** to restore the other lines. **Drops** lists individual loads and can take you to the connection on the floor. Walk mode shows the overhead runs even with the Build overlay off.

The floor uses the same equipment loads as the capacity panels. Machine air includes its automation allowance, with separate branches for finishing equipment. A purchased saw with no assigned bay reserves its power at the panel. Other building loads and reserve air stay in the totals. The routes and fittings illustrate the game’s resource model.

## Pack work for an outside vendor

Choose **My shops → New shop → Creative → Outside packing · 25 lb cartons**, enter 200 A and press **Play**. Eight mill parts weigh 8.115 lb each. Three weigh 24.345 lb, so the packer sends cartons of three, three and two along the purple lane. A separate robot packs 16 Swiss sleeves for a customer.

- Set a machine’s **Route → Outbound door** to **Outside processing**. In **Packing**, the shared bench lists the current order, lot, fill, net weight and sent quantities. Open **Cartons by work order** to select a box size. A box already in use keeps its original limits.
- The bench needs a packer. They can cover this bench alone or share it with other manual packing positions. Each lot keeps its own carton. A short final box leaves when the lot ends. Vendor cartons use shop stock and go directly through the outside door. Previously dispatched parts in older saves stay dispatched.
- At the default settings, a hand pick takes four seconds and a robot pick takes 2.8 seconds. The hands, part and carton count follow the same pick at every zoom level.

## Load a 12-foot length into the bandsaw

Choose **My shops → New shop → Creative → Saw loading · 12 ft stock**. Enter 200 A and press **Play**. The demo starts at dispatch. Watch the delivery status while the forklift collects three lengths of 6061 aluminum from the vendor. Choose **Jaws** for a close-up or **Infeed** for the full rack. To open this view in an existing shop, choose **Receiving → CNC bandsaw → View CNC bandsaw**.

1. The forklift approaches from the side and lowers the entire bundle onto the rack behind the saw. The driver withdraws the forks straight back. In the end bay, the loading arms slide back from the chip aisle after the forks clear.
2. Once the forklift clears the station, the rack presents one length to the lifting heads. The tray retracts. The heads lower the bar onto the powered rollers and release it. The game allows 15 simulated seconds to load and register a fresh length.
3. The rollers advance the stock through the open vise. The jaws close, the blade descends, and the remaining length stays stationary until the cut finishes. A 183.2 mm advance gives a 180 mm blank and a 3.2 mm kerf. After takeoff, one blank posts to the assigned pallet. The three demo lengths yield 57 blanks.

The first two saw orders have separate tiers. Later orders use their own storage shelves. The forklift retrieves one length at a time for a shared transfer tier. Separating a length at a remote shelf is simplified. The game limits a vendor bundle to 20 lengths or the vehicle weight allowance, whichever is lower. The next bundle waits until the previous one leaves its rack. The powered transfer and timings are illustrative game choices.

## Store and reuse extra blanks

Try **My shops → New shop → Creative → Blank reserve · 2 mills**. Set the service to 200 A. Open **Receiving → Blank reserve → View rack** and resume the simulation to watch the forklift bring nine titanium blanks back from the saw. W01 already holds 14 aluminum blanks. Open the rack again and choose **Stage at VM-01** to supply a repeat order without another purchase.

- The shop's forklift clears surplus from the saw, purchased stock and mill docks. After the last piece, the working tray returns its leftovers to the dock. A staffed lift needs its driver on shift. Counts change at pickup and drop-off.
- Each numbered position stores up to 120 blanks from one work order and lot. Issue all or part of a position to another order with the same drawing, alloy and compatible blank form. The forklift splits large requests across trips of up to 12 blanks, subject to its weight limit.
- Closing a job or selling a machine includes immediate putaway as part of changeover. Long stock and saw remnants stay separate. When opening an older save, unused blanks from closed lots enter the available positions once. Any overflow stays in the closed lots.
- **Departments** shows the rack footprint including forklift access. An 80 ft wide shop has three positions in 64 ft². At 100 ft wide, nine positions use 192 ft². When a fixed rack fills up, surplus waits at its source until you free space or move to a wider building.

## Read the tower lights

A powered CNC has one illuminated lens. Its gate tower uses the same three lenses, active color and night glow. A shared robot enclosure gets a single gate tower. The production board and machine inspector follow that same signal. Select a machine to see the reason on its work order.

| Lens | Machine state | Examples |
| --- | --- | --- |
| Green · bottom | In production | A running job, including lights-out operation or a bar top-up while the spindle still has stock |
| Yellow · middle | Idle | Waiting for material or staff, a full part pickup rack, spindle warm-up or lot complete |
| Unlit | Powered down | Off shift on a cell that needs staff or has lights-out operation disabled |
| Red · top | Alarm | An open gate, restart required, incompatible stock, a tank at its stop level |

Pausing the shop freezes the current indications. To try the signals in the example shop, open **Cells** at the five-axis mill. Open its gate, then close it. The red light stays on until **Restart**. The machine returns to green if it can run.

## Keep your view

Ordering, staging, tool transfers and pickup requests keep your camera and playback settings. You can watch the shelf while the forklift takes stock away. **Follow forklift** starts tracking on request. Choose **End follow**, press **Esc**, drag or zoom to stop in place. **F** fits the floor. Reopening a shop restores the saved angle and zoom with tracking off.

## Follow round stock into a Swiss lathe

Open **My shops → New shop → Creative** and select **Swiss bar delivery · 2 lathes**. Enter the service amps and choose **Create shop**. Choose **Follow delivery** to ride along with the order, or keep your current view. Press **Play** to start. The first Swiss needs quarter-inch C360 brass for instrument pins. The second is already cutting half-inch 303 stainless. You can speed up the drive, then switch to 1× for the hand loading.

The vendor brings 16 brass bars. The forklift puts the bundle on the upper cantilever rack in Receiving. Ten lengths cover the 1,200-piece order at 132 pins per bar. Those ten move to the pickup tier while six stay in reserve. The forklift retrieves the ten and sets the carrier on a rolling waist-height rack. The worker moves the rack alongside the feeder and loads one length at a time by hand.

Click a bar cart to open **Stage material** without moving the camera. Choose **View bar feeder** for a close-up, or use **Receiving → View shelf**. Switch work orders in the close-up to compare diameters and alloys. The counts follow each bar from the vendor through reserve, pickup, forks, cart, hand or grippers, and feeder. The feeder count includes the active bar. Only that bar shortens during production.

- All material-handling views share the same 12-foot geometry and stock specification. The machining cutaway retains its larger illustrative scale.
- A cart holds up to 36 bars. The weight limit can reduce a trip. A second load waits in Receiving until the cart is empty. The reserve rack draws three bundles and the pickup shelf draws one. Large orders and older saves retain their complete inventory even above these display limits.
- Magazine space is estimated from six inches of usable width. Hand loading takes 20 simulated seconds per bar. These are game settings. An assigned operator or an available support worker can load during staffed hours. A cart can use power assist when nobody is available to move it. With hand loading selected the feeder still waits for a person. A lathe with stock can keep cutting during a top-off.
- In a narrow shop with the bandsaw before the lathes, Receiving flags a potential overlap with the ends of a long bar. Check the layout by widening the shop or placing the lathe bays first. The warning does not block the trip or reroute it.

## Follow a pallet from the saw to the mill

For a quick demonstration, choose **My shops → New shop → Creative → Saw pickup · 2 mills**, enter the service amps and create the shop. It starts paused at the pickup rack. Press Play, then switch to **Mill dock**. The offline package includes the same work orders in **Saw pickup.foundry.json**.

In any shop with saw-fed mills, open **Receiving → CNC bandsaw → Pallets**. The starting shop has two work orders at the saw. VM-03 has 16 aluminum blanks and MT-04 has nine titanium blanks. Use the work order selector to switch lots. Open **Mill dock** to watch the receiving rollers and working tray. Use **Stage…** to request a quantity. Saved shops keep their own orders and stock.

- Each cut adds one drawing-sized blank to its work order. Two lots share a rack, with one pallet per lot above a shared pickup shelf. More pairs get their own racks near the corresponding stock. For those pairs the model posts the blank to the correct rack after takeoff and skips the walk over to it.
- **Stack** includes queued blanks until a load is assigned. **Pickup** shows that load on the bottom shelf. When the forks lift it, the count moves from **Pickup** to **Forks** and the saw balance falls by the same amount. A load of 12 picked from 16 leaves four. Other lots stay untouched.
- The forklift puts the pallet on the **Dock**. It waits there until the forklift has cleared the station and the **Tray** is empty. The shuttle then takes nine simulated seconds to feed the tray. A second delivery cannot land on an occupied dock. The empty skid returns on the lower rollers.
- A blank moves from **Tray** to **Cycle** when the operator or robot picks it up. **Used** counts completed cycles. The blank keeps its drawing dimensions on the way into the vise.

The game allows 12 blanks per layer and 10 layers at the saw per job. The saw stops at 120 blanks for that job and can cut for another order. A delivery takes at most one layer, subject to the forklift weight limit. Requesting 31 blanks queues loads of 12, 12 and seven when weight permits. Larger balances from older saves and purchased stock keep their full counts on the labels, with up to 120 individual blanks drawn per pallet.

## Watch a briquette drop

Select a cell with a briquetting press and open **Chips**. Each press stroke releases a compact into the sack. A free fall at 9.81 m/s² lasts roughly 0.46 seconds in an empty sack and 0.25 seconds near the top, followed by a short settling motion. The animation represents the press cadence. The scrap ledger tracks actual chip weight from production.

## Tool storage and setup

Open **Receiving → View bay** to see the incoming lane, the tool check-in counter and the crib along the north wall. The counter shows sample parcels, inserts and a packing list. It does not create inventory or place vendor orders.

Open **Receiving → Tool crib**, choose a machine, then select **Issue** beside a spare. To watch the drawer open or the vending machine dispense, view the matching cabinet first and issue the spare through **Open inventory**. Use the arrows to visit the machine’s red toolbox and look for its numbered pocket. **Open inventory → Return** puts the spare back in its assigned bin. You can also click a toolbox on the floor or open **Work order → Tool storage**.

Each Swiss lathe, turning center, vertical mill and five-axis mill gets a toolbox. The two vertical-spindle mill types also get a cart of spare toolholders. A staffed machine adds a pink granite surface plate on a braced steel stand with swivel casters and leveling feet. Open **Tool storage → Gauge table** to see the digital height gauge touching a 25.400 mm reference block, alongside calipers, outside micrometers and a dial indicator. The height reading is a fixed reference. The final QC bench uses the same plate and gauge. Switching to automation removes that table. The receiving bandsaw has setup drawers built into its base.

Each tool on a machine’s current work order reserves one spare position. Two machines using the same insert get separate bins. Open **All tools by type** to see how many of each tool remain in the crib. Select a bin or toolbox to jump to its machine and pocket. A borrowed spare stays assigned to the cell through saves and storage changes. A fresh lot returns that cell’s spares. Installed cutters keep working during checkout. The model tracks location and capacity without simulating wear or purchasing replacement cutters.

| Shared storage | Positions per unit | Career cost | Single-phase load |
| --- | ---: | ---: | ---: |
| Manual cabinet | 30 | Included | None |
| Automated vending | 36 | $16,000 | 4 A and one drop |

New shops and saves that predate tool storage start with manual cabinets. Existing crib settings and checked-out tools carry over. Cell furniture is included. The bank expands in Receiving as the work orders change. A four-cabinet bank holds up to 120 spares and uses compact fronts to leave room for the forklift and both coolant pallets. Career charges for each additional vending unit and credits 60% on resale. These values are gameplay assumptions. Try the **Workpiece library** preset to see 40 assignments spread across two units.

## Pack by work order

Every customer line gets its own cart dock, pick position, counter and carton. Open **Packing** and select **Preview** to try the last two picks and sealing cycle. Preview uses the proposed settings and leaves your stock and budget alone. **Watch live** applies the settings and centers the camera on that station. Resume the clock to follow real work after final QC. The outside processing door has a separate staffed bench.

**Match** follows machine automation. Choose **Packing robot** or **Seated packer** to control packing independently. With **Share one packer across manual benches** enabled, one employee serves all manual positions. Otherwise each staffed bench adds one person per shift at the packing wage. A robot can finish released pieces off shift. Its example price is $24,000 and its three-phase load is 5 A. Older Career saves start with manual packing so they can choose when to invest.

Under **Carton size & limits**, adjust usable space, net weight and piece count. Defaults are 360 × 260 × 180 mm, 25 lb net and 100 pieces. Foundry tries six orientations of the finished part envelope, allowing 6 mm separation per piece. Round parts use maximum OD and finished length. The tightest limit wins. Oversize parts wait for a carton that fits. On any line you can switch from the shop size to a compact 180 × 130 × 90 mm carton or a large 540 × 370 × 430 mm carton. All three use one shared supply of empty cartons.

| Workpiece with default alloy | Pieces per carton |
| --- | ---: |
| AS-102 Swiss sleeve | 100 |
| AM-304 vertical mill part | 4 |
| AF-405 five-axis part | 3 |
| AF-478 five-axis part | 1 |

A station opens one carton when it starts packing. Each piece goes into a separate pocket. A foam divider covers completed layers. The station remembers the box size, mass limit, lot and fill level across changes and saves. A 237-piece sleeve order with no rejects uses three cartons of 100, 100 and 37. **Seal partial cartons** sends the currently released quantity early. The final short carton closes after the lot clears QC and assembly.

The default cycle is 26 shop seconds for one piece, closure and transfer. Each additional pick adds 2.8 seconds by robot or 4 seconds by hand. Stations can run in parallel. A full box reserves a staging cell, moves along the rollers, then goes onto its pallet. A pallet receiving a carton waits for that transfer before pickup.

**Shipping** tracks up to 12 cartons per pallet. The payload includes parts, one tare per carton and one pallet tare. Sales use piece counts. Auto pickup responds to the staging threshold, a full staging area or a finished lot. Earlier saves keep their sealed cartons. New settings apply to the next box.

## Sort sealed cartons by lot

Open **Shipping → Lot staging**. Existing shops start on **Automatic**. Choose **Manual**, open **Personnel** and check **Lot staging** for the employee who will handle sealed cartons. Packing and staging are separate jobs and can share a worker.

One worker takes one sealed carton at a time to the pallet reserved for that work order and lot. The next sealed carton waits at its packing station. If the sorter is absent, a carton can reach the stop and wait there. A carried carton finishes its manual transfer before a switch to automatic handling. Staging counts increase when the carton lands on the pallet. **Auto pickup** controls dispatch of the truck independently.

Try **My shops → New shop → Creative → Hand sorting · 2 lots**. Enter 200 A and press **Play**. Two mills have finished eight pieces each. Watch four cartons of four go to S01 and S02. The sorter starts at $23/hr and the belt moves at 0.65 m/s. Both are simulation assumptions.

## Feed the shared saw

**Receiving** shows missing 12-foot lengths after accounting for the rack, outstanding orders, reserved remnants, cut blanks, forklift transfers and stock at the machine. Order missing lengths there. Sawing waits for put-away. Each completed cut adds one blank to the outfeed. A remnant stays with its work order.

| Material | Estimated seconds per blank |
| --- | ---: |
| 6061 aluminum | 34 |
| 303 stainless | 65 |
| C360 brass | 37 |
| Ti-6Al-4V | 249 |

These game estimates use a 124 × 40 mm rectangular section, illustrative material rates informed by the [Starrett band saw guide, pages 2–3](https://www.starrett.com/docs/default-source/user-guides/band-saw-blades/starrett-band-saw-blade-reference-guide_bulletin-1037.pdf#page=2), and 18 seconds for handling. A higher minimum cycle adds time.

## Follow the Swiss bushing

Choose **New shop → Creative → Workpiece library** and enter **800 A**. Open **Cycles** and select **SL-03 · Swiss lathe · Cabin latch bushing**. Use the chapter buttons or pause and scrub the cycle. The normal view starts at the guide bushing. **View headstock** reveals the sliding spindle and telescoping feed tube behind the casting. **Back to cutting area** keeps the current time.

| Chapter | What moves |
| --- | --- |
| Drill | Y1 lowers the main gang until the carbide drill faces the bar on center. Z1 feeds the rotating stock onto the stationary drill. |
| Rough ID / Finish ID | After the Ø5.4 mm drill, the gang presents a micro boring bar. X1 sets the radial offset. Z1 feeds the stock for the Ø5.86 mm rough bore and Ø6.00 mm finish bore. |
| Rough OD / Finish OD | Y1 selects the rougher, then the finishing insert for each supported section. X1 follows the outside profile as Z1 feeds the bar through the guide bushing. |
| Section 2 | Finish the second length while the first stays clear of the guide. The readout follows the remaining guide support. |
| Part off | Y1 brings the parting blade to center height, lifting both front tools clear. The subspindle grips the part at matching speed before cutoff. |
| Back work | Z2 pulls clear, X2 crosses, and the independent Y2 post indexes a 90° countersink. Z2 feeds the rotating bushing onto the tool to cut a 0.4 mm rear bore chamfer. |
| Eject | X2 moves toward the operator and the subspindle drops the part into the receptacle feeding the conveyor. |

The two front holders face the material from the X1/Y1 gang. They share a slide with a five-position radial gang. On the sleeve and bushing it carries the parting blade, finishing insert and separate roughing insert, with two spare pockets. The pin leaves the roughing pocket empty. The left-fed Swiss has a recessed back-working tool bank on the operator side of the guide casting. Only the tool block indexes inside the fixed opening. The Y2 ways, ball screw and live-tool drive are concealed behind the wall. The four upper stations sit parallel to the guide on the same horizontal centerline. On the bushing, Y2 raises the lower row 12.5 mm as X2 moves the subspindle across. The bank returns after Z2 clears. The [Star ECAS-20](https://starcnc.com/product/ecas-20/) provides a reference for independent backworking. Foundry uses a generic eight-position bank.

Build, Walk, Cinema and Watch Cycle share one Swiss assembly. The subspindle housing, saddle, rails and gang carrier use the scale of the enclosure. The collet, tools and workpiece keep their drawing dimensions. The saddle follows Z2 while the spindle crosses on X2. The bed and the bracket for the receiving chute leave the chip conveyor clear.

The main collet and guide fit the incoming bar. The pickup collet fits the turned diameter. The simulated housings and seats fit around those parts. **Purchase** and **Setup** show the body dimensions and area separately from the overall width with the 12 ft bar feeder. Reserve extra room for the chip system, pump, guarding and service access. Each cell retains its 20 ft lane and raised viewing window.

The table gives head diameter, shank diameter and overall length in mm for each tool. The last column gives the nominal enclosure width and depth in mm. It excludes projecting controls, external equipment and open doors.

| Capacity | Workholding reference | Main and pickup collets | Guide bushing | Body on floor |
| --- | --- | --- | --- | --- |
| 8 mm | [Star SL-10](https://starcnc.com/product/sl-10/) | [TF15](https://f-britsch.com/wp-content/uploads/2022/08/STAR-SL-10.pdf#page=2) · 21 / 15 / 64 | TD10 · 20.5 / 16 / 59 | 1,865 × 795 |
| 12 mm | [Citizen L12-X](https://marucit.com/products/l12.html) | TF16 · 21 / 16 / 64 | SD125R · 21.8 / 18 / 60 | [1,840 × 970](https://www.citizen.de/fileadmin/pim/machine_brochures/cincom/en/Cincom_L12_en.pdf#page=5) |
| 20 mm | [Citizen L20-2M12](https://irp.cdn-website.com/983ddb43/files/uploaded/Citizen_Cincom_L20-2M8___L20-2M10___L20-2M12.pdf#page=8) | TF25 · 35 / 25 / 77 | [TD25NS](https://www.precollet.com/wp-content/uploads/2025/04/PG25NS-TD25NS-Guide-Bushing-Drawing-Precollet.pdf) · 34 / 28 / 82 | [2,120 × 1,220](https://www.citizen.de/fileadmin/pim/_default_upload_bucket/Cincom_L20_en.pdf#page=5) |
| 32 mm | [Citizen L32](https://marucit.com/products/l32.html) | [TF37SP](https://pronix-tools.com/more-machine-models-collets-guide-bushes/) · 47 / 36.98 / 92 | [TD32](https://selicatooling.com/guide-bushings/) · 48 / 42 / 82 | [2,520 × 1,382](https://www.citizen.de/fileadmin/pim/machine_brochures/cincom/en/Cincom_L32_en.pdf#page=6) |
| 38 mm | [Citizen L32, 38 mm option](https://marucit.com/products/l32.html) | TF43 · 53 / 42.95 / 92 | STM38 · 54 / 48 / 82 | [2,520 × 1,382](https://www.citizen.de/fileadmin/pim/machine_brochures/cincom/en/Cincom_L32_en.pdf#page=6) |

The [iSwiss collet](https://iswisstools.com/dead-length-collets/) and [guide bushing](https://iswisstools.com/guide-bushings/) tables supply the other dimensions. The smallest class keeps its 8 mm game limit on hardware from a 10 mm SL-10. The 38 mm option shares the 32 mm cabinet. The simulation uses illustrative spindle housings, slide clearances and feeder connections. Use the manufacturer’s installation plan for real floor layouts.

This is a generic Swiss layout with simplified mounts and a separate view of the cutting area. The [Citizen Cincom L32 Type XII construction diagram, page 3](https://cmj.citizen.co.jp/cms/cmj/english/catalog/e_L232_202410.pdf#page=3) was an earlier reference. The front tool mounting is specific to Foundry. The axis panel shows simulated travel from local reference positions, with X1 in diameter units. The bushing chamfer is a sample work order. The sleeve uses a drill followed by a reamer. The solid pin skips both.

## Follow a drawing

The **Workpiece library** preset uses a 100 × 260 ft floor and starts with stock and coolant in every cell. Open **Cycles** to pick a part by name. The offline package also includes **Workpiece library.foundry.json**.

Select a machine, then open **Work order → Edit or start work order**. The picker lists only programs that fit the selected machine and setup. Changing the drawing selects its stock, tools, default alloy and cycle. Selecting another alloy updates chip yield and the estimated shipped weight. You can enter a measured weight to override the shipping estimate. **Watch cycle → Cutaway** shows the active tool and work coordinates.

| Machine | Work orders | Tooling and features |
| --- | --- | --- |
| Swiss lathe | AS-102 sensor sleeve, AS-118 instrument pin, AS-121 cabin latch bushing | A small profiling insert and parting blade work from round bar. The sleeve is reamed. The bushing uses a micro boring bar and a rear countersink. The stepped pin is solid. |
| Turning center | AT-214 bearing collar, AT-227 instrument bezel, AT-254 cable guide roller | The turret pilots, drills and bores the large IDs. The roller has a reamed bore and a round insert forms its groove. |
| Vertical mill | AM-304 avionics cover plate, AM-326 sensor mounting plate, AM-369 hinge mounting block | End mills cut a channel, parallel slots or paired pockets. A 140° twist drill produces blind holes. |
| Five-axis mill | AF-405 gimbal seat block, AF-451 instrument saddle, AF-478 optical baseplate | An end mill cuts the seat, pocket or concentric recesses. The trunnion indexes for flat-bottom drilling at 22°, 18° or 15°. |

New Swiss orders use ½-inch bar for the sleeve and bushing and ¼-inch bar for the pin. The turning center takes 1½-inch bar. Yield allows 150 mm for unusable bar length and 1 mm for facing plus a 1.5 or 3 mm parting blade. Mills use 180 × 124 × 40 mm blanks. The saw model allows a 50 mm trim and 3.2 mm kerf. Density and nominal removed volume determine estimates. Saw waste and end remnants are excluded from the machine chip estimate.

Existing stocked orders retain their previous piece yield until the next lot. If an older lot has an incompatible bar size, the cell stops. Choose **Start a new lot** to archive the remaining stock, then order the required diameter in **Receiving**.

## Start a career or build freely

**Creative** has unlimited funds. With **Auto-size floor** enabled, extra machines can add depth and a full rack can add width. Saves from before careers were introduced open in Creative. Choose **Start career** above the machine library or **My shops → New shop** to create a separate shop. The opening screen shows the cost of the floor, service, shared inspection kit and forklift before you commit. Run multiple shops independently.

| Mode | Starting funds | What happens next |
| --- | ---: | --- |
| Creative | Unlimited | Set your own equipment estimates and experiment with layouts. |
| Easy | $10,000,000 | A billionaire contributes another $10 million every 365 shop days. |
| Medium | $3,000,000 | One contribution. Grow the business with customer shipments. |
| Hard | $750,000 borrowed | Every 30 days, pay $12,500 of principal plus 0.5% of the outstanding balance. Early repayments are available. |

**Career buildings have a fixed footprint.** Existing careers keep their current dimensions. Select the floor area and choose **Price a move** to compare bay count, blank positions and remaining cash. More depth adds machine bays. More width adds shelving. A move requires a larger total area, enough room for the existing shop and enough cash to pay the bill.

The game charges $5,000 for transport, $3,500 per installed CNC for rigging and $6 per square foot for the entire new fit-out. For example, moving one CNC from 3,200 to 6,000 ft² costs $44,500. Equipment, service, inventory, people and jobs move instantly. The bank records the charge and the old fit-out has no resale value.

Careers start paused with one eight-hour shift. Try a vertical mill and order 120 pre-cut blanks at Receiving. Follow the delivery or advance an hour, then stage stock at the mill. Use **Shipping** to call a flatbed for a partial load. Shipping posts revenue when the truck leaves. Outside processing sends parts to a vendor and earns no customer revenue.

Click the balance above the library to review cash, payroll, shipments, supplies, overhead and any loan. The goal is $1 million in operating profit with no debt and nonnegative cash. Owner funding and equipment sales do not count toward profit. If cash goes negative, finish existing orders or sell equipment at 60% of list price. New purchases must fit the budget. Prices, terms and the billionaire scenario are fictional game rules. No tax accounting is simulated.

## Inspect customer work

Choose **Final QC → Enter lab** to walk into the enclosed inspection room. **Overview** cuts away the ceiling. Watch the sliding entry door, pallet transfer shutter and temperature and humidity displays.

The temperature target uses the [20 °C dimensional reference described by NIST](https://emtoolbox.nist.gov/faq/faq.asp). The simulation reserves 12 A of three-phase service for conditioning. The demo has 300 A service. Switch off **Climate control** and advance the clock to see incoming inspections queue while released cartons continue to packing. Once restarted, the room must stay within 19–21 °C and 35–55% relative humidity for ten simulated minutes. These game settings illustrate a hold and recovery. They do not model part soak time, measurement uncertainty or lab certification.

Open **Final QC** in Shop utilities to view the department, set a final inspection for each lane or watch a cycle with the play button. A gauge table is always present. The first customer lane brings in the comparator and CMM. The department uses one shared queue. Assembly holds and packing come after release. Previously packed lots keep their shipping status. Older direct-to-pack lanes now send new work through the hand bench.

| Final check | Simulated time | What to look for |
| --- | ---: | --- |
| Hand gauges | 25 s | An inspector measures the part with calipers. The micrometers are bench props. |
| Optical comparator | 20 s | The operator reviews a projected profile. |
| Bridge CMM | 75 s | A ruby stylus touches the part and retracts between contacts. |

Assign **Final QC** to cover the lab and **In-process inspection** for each cell to sample. A shared inspector can leave the lab between checks. Each cell holds one pending sample. **Final QC → Floor sampling** shows the target, planned checks per hour, next pick and any shortfall. **Rounds** follows the inspector. A 1,200-piece order targets 80 checks, averaging four per hour at 60 parts per hour. The first piece starts the plan. Later picks vary within successive production intervals. Off-shift production, travel and gauge time can leave the inspector behind.

Sample sizes and review thresholds use the [AQL 1.0 general level II normal sampling table](https://qmbench.com/reference/aql/1/). For the example lot, the third sampled defect flags a review. Foundry holds individual defects. Floor checks are spread over production and do not constitute a formal [lot acceptance decision](https://www.itl.nist.gov/div898/handbook/pmc/section2/pmc21.htm). Every customer piece still needs final release.

## Scale departments

**Departments** summarizes the current floor. Receiving adds a shelf per machine. In Creative, **Auto-size floor** grows in 20-foot bays and contracts back to the depth you chose as machines leave. A fixed floor keeps its original shell. Packing stations line both sides of the shipping conveyor as needed. Additional stations use a return conveyor along the east wall. Customer staging uses two cells per lane, up to six. A reserved space and occupied pallets remain until dispatch.

Machines sharing an alloy can share a scrap bin. Conventional hoppers use one bin per needed grade. Briquetting presses use sack pads. A new bin appears when a grade is needed. After a changeover the scrap company collects unused bins, including partially filled bins, on a weight-limited flatbed. The one shop forklift clears any remaining loose chips first. The yard retains occupied sack pads until pickup. Use **Chip yard** to adjust storage.

## Look inside the equipment

Choose **Cycles** above the shop floor. In a fresh demo, the viewer opens on the five-axis robot. Use the selector or arrows to change machines and inspections. **Watch cycle** in the work order opens the selected machine. An inspection's eye button in **Route** opens its own close-up.

- Switch between **Cutaway** and **Exterior** at the same point in the cycle. The starting shop includes two Swiss machines, a vertical mill and an automated five-axis mill. Add a **Turning center** from the library to see a conventional lathe.
- **MT-04 · Robot · Full cycle** follows a rail-mounted arm as it picks a blank, seats it in the vise and retreats. The doors close, the mill cuts a channel, then the robot grips the plate, waits for the vise to release and sets the part on the discharge locator. Follow the loose plate through staffed grinding, automated coating and optical inspection. The camera hides the front fence for visibility. The gate remains in the floor layout.
- **VM-03 · Operator · Full cycle** shows an operator carrying stock with both hands. After milling, the plate goes through CMM inspection and staffed deburring. Jump to **Load**, **Cut**, **Unload**, **Set down** or **Route** to review a handoff. **Route** appears when the machine has downstream steps.
- To compare both modes on the same mill, select it on the floor and open **Setup → Machine tending**. Choose **Automated** or **Operator attended**, check the shift assignment and choose **Apply setup**. Open **Watch cycle** in the work order.
- Drag to orbit, pan with a right-drag or two fingers, and use the wheel, a pinch or + and − to zoom. The target icon restores the camera. For presentations, choose the eye icon or press **H** to hide controls. Tap the scene or press **H** again to restore them.
- Pause, scrub the timeline or use ½ and ¼ speed to study the motion. **Esc** returns to the shop. This preview pauses production and preserves the work order and inventory, even on an idle machine.
- The vertical mill moves the cross saddle and table in Y and X. The head moves only in Z. The coordinates show cutter position relative to the work, so the slides move in the opposite direction. The 5-axis example indexes the B/C trunnion after retraction.
- The Swiss sliding headstock feeds bar stock through a fixed guide bushing. The single-spindle turning center uses a fixed headstock and an X/Z turret. The examples show external profiling, cutoff and part handling. X uses diameter values.
- The **6″, 8″ and 10″** turning centers keep one main spindle and one upper 12-station turret. Choose **View turret** to follow the drum as it retracts and indexes. The three soft jaws grip the stock at its actual diameter. The chuck bodies measure 169, 210 and 254 mm across, based on the Kitagawa [B-206](https://www.kitagawa.com/en/mtools/inc/data/PDF/B-200%20series.pdf) and [BB208 and BB210](https://www.kitagawa.com/en/mtools/inc/data/PDF/BB200%20series.pdf). Turret flats span 286 or 320 mm using [Mario Pinto tooling drawings](https://www.interempresas.net/FeriaVirtual/Catalogos_y_documentos/204488/MARIO_PINTO_Catalogo_Portaherramientas_giratorios.pdf#page=132) for scale. Turning inserts sit in shaped pockets with backing and fasteners, informed by a [Seco DDJNR holder](https://www.secotools.com/article/p_02588145?entryPoint=ProductDetails%2FMS).
- To watch a twin transfer, choose **New shop → Creative → Workpiece library**, enter **800 A**, then open **Cycles → TC-04 · Turning center · Bearing collar → View turrets**. To add one to any shop, choose **Turning center → 8″ twin**. The right spindle matches the main spindle and grips the work before cutoff. It carries that same part to the lower turret for a 0.35 mm rear bore chamfer, then ejects it into the catcher. The two turrets work on one part in sequence. The simulation does not overlap successive parts.
- The twin uses the opposed layout of the [Mazak HQR-200MSY](https://www.mazak.com/jp-en/products/hqr/) and its [brochure dimensions](https://mazarom.ro/wp-content/uploads/2025/01/HQR-SERIES-SmoothCNC-EE.pdf#page=11). The enclosure measures 3.510 × 2.641 × 2.497 m before projecting equipment. The feeder, chip conveyor and service space need additional floor area. Mounting details, cycle allowances, utility demand and prices are estimates for gameplay.
- A bridge CMM approaches three top-face points, then touches four bore, outside diameter or side-face locations with a ruby stylus. The optical head captures four views without touching the work. Milled work adds a depth touch on each machined floor. The comparator uses the selected drawing’s end or top projection. The displayed contacts illustrate the motion. They do not calculate dimensional errors.
- **Walk** puts you on the floor beside the enclosed machines. Try looking through a window with production running.

The enclosures and mechanisms are original, generic 3D models. The shop uses a shared set of reflected light fixtures, glazed doors, painted castings, steel finishes, contact shading and depth of field. The close-up view uses camera framing to show the drawing-scale stock and probe. These illustrative parts and tool motions are unsuitable as controller programs. The example five-axis program uses indexed positioning between cuts. Full loading cycles apply to the two mill types. Turning and Swiss examples retain their bar-fed programs. The simulated toolpath sets the time for each work order. Inspection settings control how the parts are checked.

## Run a first job

1. Open **Main workshop → New shop**. Choose an empty floor, set its width and depth in feet, and enter the available three-phase amps. Check single-phase service and drops. The footprint stays fixed unless you enable expansion.
2. Add a **Swiss lathe**. Open **Edit or start work order** and select **Instrument pin**. The example uses brass and a 1,200-piece lot. New machines start without material. Their initial coolant charge comes from the shared shop supply.
3. Open **Receiving**. Select the work order and order 10 quarter-inch, 12-foot bars. **Match lot** uses the unfilled portion of the order. The first purchase locks the form and diameter to that work order. Changing part or grade starts a fresh lot. Surplus from closed lots stays segregated.
4. Watch the vendor back in and the shop forklift deposit the stock at the labeled rack. The displayed quantity becomes available at put-away. Use **4×** to speed up the trip. The clock can also advance an hour, shift or day.
5. At the machine, choose **Stage material**. Request a partial delivery or **All remaining**. Each bar yields 132 pins, and the example magazine takes 24 bars. Additional bars can wait on the waist rack. On-shift support staff or an assigned machine operator refill the magazine. Turn on automatic requests to replenish from that same shelf at 25% remaining.
6. Add a **Vertical mill** or **5-axis mill**. Choose pre-cut blanks, pre-machined blanks or install a shared CNC bandsaw at Receiving and order 124 × 40 mm flat bar. The example saw yields 19 blanks per 12-foot length. Stage cut blanks at the machine. The working tray holds up to 12 blanks. One more pallet can wait at the dock.

## Try a saved scenario

Load **First full carton.foundry.json** and open **Packing → Watch live**. There are 99 sleeves in the open carton. Resume to see the first 100-piece carton close. **One length short.foundry.json** starts at 19 of 22 blanks. Use **Receiving** to order the remaining length for the final three blanks.

The offline bundle includes **First shift.foundry.json**, a Hard career two hours into a vertical mill job with a walking inspector and optical final QC. Open it with the folder button and review the balance, inspection log and pickup cells.

From the offline bundle, open **Bar delivery.foundry.json** with the folder button and choose **Follow forklift**. If paused, press **Play** to watch the load travel to the rack. **Mixer check.foundry.json** starts with a low mill tank after about 49 hours of cutting at an accelerated loss rate. Open **Coolant**, take a reading and check the top-up recipe.

## Manage fluid

**Coolant** shows machine tanks, oil and concentrate reserves, remaining mixing water, chip losses, evaporation and press recovery. The empty shop starts with two 55-gallon drums of oil and one drum of concentrate. **Show drum bay** focuses on the oil and concentrate pallets facing Receiving. Both have fork pockets and a marked approach. The floor shows up to four drums of oil and two of concentrate. **Drums & water** adds stock directly. The vendor flow handles job material.

- The example Swiss tank draws 32 gallons of straight oil. Other machine types start with a 10% concentrate mixture. If a full first charge is unavailable the machine waits. Replenish supplies to fill empty tanks.
- Each tank loses fluid only while its machine is cutting. **Setup** edits the base loss. **Chips** adds an optional press. Recovery is limited by chip production and carryout, with recovered fluid going back into that tank. A fully recovering press leaves a modeled five gallons of residual loss per 8,760 oil-machine running hours at the default settings.
- In a water-soluble tank, 75% of the base loss is modeled as water evaporation. An on-shift operator or support worker uses **Read refractometer**, then **Top off**. The disperser replaces the missing components to restore 10%. An example $350 sensor can do this automatically at 90% full. Production stops at 75%.
- The **Power** and **Compressed air** cards flag capacity shortfalls for planning. **Staff & costs** controls shifts and forklift type. **Personnel** controls the team, responsibilities and hourly rates. Shop service and cost figures are illustrative.

## Explore and save

Drag to orbit, right-drag to pan and scroll to zoom. **F** fits the floor. In **Walk**, use WASD, drag to look, hold Shift to run and press Escape to exit. **Cells** visits automated equipment. Robot-loaded mills have service gates. Bar feeders remain open.

Use **Route** for inspection, finishing, customer shipping or outsourcing. Set each finishing step to **Automated** or **Staffed** independently. A staffed station has its own operator, shift assignment and hourly rate. Its operator moves the pallet into the station and returns it to the line. Without a buffer between stations, a missing operator holds the entire line. Existing saves default to automated finishing until you change the step.

**Shipping** manages final QC, assembly holds and staging by work order. **Truck loads** controls the example weight budgets. **Chip yard** manages segregated bins and super sacks. One forklift shares these duties with stock transfers.

Use the shop name to switch, duplicate or create layouts. Alt+1 through Alt+9 select the first nine shops. Only the active shop advances. Saves stay in the current browser. **Save all shops** exports a collection. Open the file with the folder button on another device or when moving between the offline and hosted apps. Earlier layouts are imported with charged tanks and their existing stock.

## Build and test

The app runs in a WebGL 2 browser. Open **Foundry.html** directly for offline use. For development, use Node.js 22 and run

```sh
npm ci
npm test
npm run build
```

With Playwright and Chrome, run `node checks/simulator-ui.mjs` for the machine picker and empty-shop library, `node checks/practice-ui.mjs` for the machine panels and MDI, and `node checks/mill-panel.mjs` for offline mill controls and shop isolation. The separate `node checks/vf2-online.mjs` check opens the real third-party simulator and requires an internet connection.

Run `node checks/floor-ui.mjs` with Playwright and Chrome to check the parked forklift, an empty Swiss operator mat, personnel cards, racks and bench assignments.

Run `node checks/jet-ui.mjs` with Playwright and Chrome to test a waterjet purchase, jobs, plate orders, supply controls, cycle viewer and mobile simulator.

With Playwright and Chrome, run `node checks/sound-ui.mjs` to verify shop playback, mute, the air knife and the audio tracks in downloaded Cinema clips. Set `FOUNDRY_URL` to test a hosted copy.

For optional browser tests, install Playwright and Chrome, then run `node checks/purchase-ui.mjs`, `node checks/cart-ui.mjs`, `node checks/workspace.mjs`, `node checks/equipment.mjs`, `node checks/playback.mjs`, `node checks/services.mjs`, `node checks/infeed.mjs`, `node checks/camera.mjs`, `node checks/floor-ui.mjs`, `node checks/crew-ui.mjs`, `node checks/touch.mjs`, `node checks/staffing-ui.mjs` and `node checks/building.mjs` after building. The tests exercise machine purchase reviews, retrofits, insufficient funds, mobile controls, cart assignments, batch sizes, conveyor purchases, consecutive live cycles during sack replacement, read-only machine times, mixed automation, independent magazine loading, guarded process robots, Swiss tray fit, bin handling, rail transfers, size selection, hand sorting, the operator view, door access in Walk and preview, Y2 selection, mill rates and cutting chapters, clock rates through active and idle periods, utilities, outside packing, the saw, worker cards, lathe inspection assignments, mouse and touch camera controls, work orders, reserve and paid moves in isolated browser profiles.

The build bundles Three.js, the simulation, the nine 48 kHz mono PCM recordings in **src/sounds**, UI and notices into **Foundry.html**. No server or API key is needed. **node checks/examples.mjs** generates sample layouts. The published homepage is **docs/index.html** in the [CNC Toolbase site repository](https://github.com/gsabin86-ctrl/Cnc-tools). For later releases copy the rebuilt HTML to that file. Keep **docs/foundry/index.html** as a redirect for older bookmarks. The tool catalog is under **docs/database/**. The **Tool database** link appears in the header or in the actions menu on phones.

## Equipment references

The generic layouts draw on the [Haas VF-2 layout drawing](https://legacy-aem.haascnc.com/content/dam/haascnc/pdp_feed/mld/vf-2_mld__1_2023.pdf), [Haas UMC-500](https://www.haascnc.com/machines/vertical-mills/universal-machine/models/umc-500.html), [Citizen Cincom L32](https://cmj.citizen.co.jp/cms/cmj/english/catalog/e_L232_202410.pdf#page=3) and [Haas ST-20](https://www.haascnc.com/machines/lathes/st-series/models/standard/st-20.html). The six-axis tender takes visual cues from the [FANUC M-20iD/25](https://www.fanuc.eu/eu-en/product/robot/m-20id25). The inspection examples follow the bridge arrangement of the [Mitutoyo CRYSTA-Apex](https://www.mitutoyo.com/products/coordinate-measuring-machines/standard-coordinate-measuring-machines/crysta-apex/) and [Renishaw touch-probe principles](https://www.renishaw.com/cmmsupport/knowledgebase/en/probe-product-overview--27686). The models were built for this simulator. No manufacturer affiliation is implied.

## Simulation limits

This is a layout game. Equipment geometry, utility budgets, staffing, yields and travel times are scenario assumptions. The delivery model uses one bundle per vendor visit, shares the forklift and trailer weight settings, and splits heavy orders. Quantities are tracked by the ledger. The simulation simplifies the movement of workers, cartons and the separation of bundles between rack levels. Larger orders can accumulate on shelves without a physical rack-fit check. The model does not establish real equipment limits, safe clearances or code compliance.

Three.js and Lucide notices are embedded in the standalone HTML.
