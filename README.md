# Foundry

[Play Foundry at CNC Toolbase](https://cnctoolbase.com/foundry/) · [Download the offline app](https://github.com/gsabin86-ctrl/Foundry/raw/refs/heads/main/Foundry.html)

Build and walk through a CNC machine shop in 3D. Try a work order from the first vendor delivery through inspection and shipping. See how adding machines changes the demand for air, power, people and coolant.

![Foundry shop floor with CNC cells, material racks, chip yard and dispatch](Workshop%20preview.png)

## Run a first job

1. Open **Main workshop → New shop**. Choose an empty floor, set its width and depth in feet, and enter the available three-phase amps. Check single-phase service and drops. The footprint stays fixed unless you enable expansion.
2. Add a **Swiss lathe**. Open **Edit or start work order** and select **Instrument pin**. The example uses brass and a 1,200-piece lot. New machines start without material. Their initial coolant charge comes from the shared shop supply.
3. Open **Receiving**. Select the work order and order 25 quarter-inch, 12-foot bars. **Match lot** uses the unfilled portion of the order. The first purchase locks the form and diameter to that work order. Changing part or grade starts a fresh lot. Surplus from closed lots stays segregated.
4. Watch the vendor back in and the shop forklift deposit the stock at the labeled rack. The displayed quantity becomes available at put-away. Use **4×** to speed up the trip. The clock can also advance an hour, shift or day.
5. At the machine, choose **Stage material**. Request a partial delivery or **All remaining**. With a full order, 24 bars fit the example magazine and one waits in the crate. On-shift support staff or an assigned machine operator refill the magazine. Turn on automatic requests to replenish from that same shelf at 25% remaining.
6. Add a **Vertical mill** or **5-axis mill**. Choose pre-cut blanks, pre-machined blanks or install a shared CNC bandsaw at Receiving and order square stock. The example saw yields 12 blanks per 12-foot length. Stage cut blanks at the machine. Robot pallets hold 12 blanks, and surplus waits beside the cell.

## Try a saved scenario

From the offline bundle, open **Bar delivery.foundry.json** with the folder button and choose **Follow forklift** to see a load on its way to the rack. **Mixer check.foundry.json** starts with a low mill tank after about 49 hours of cutting at an accelerated loss rate. Open **Coolant**, take a reading and check the top-up recipe.

## Manage fluid

**Coolant** shows machine tanks, oil and concentrate reserves, remaining mixing water, chip losses, evaporation and press recovery. The empty shop starts with two 55-gallon drums of oil and one drum of concentrate. **Drums & water** adds stock directly. The vendor flow handles job material.

- The example Swiss tank draws 32 gallons of straight oil. Other machine types start with a 10% concentrate mixture. If a full first charge is unavailable the machine waits. Replenish supplies to fill empty tanks.
- Each tank loses fluid only while its machine is cutting. **Setup** edits the base loss. **Chips** adds an optional press. Recovery is limited by chip production and carryout, with recovered fluid going back into that tank. A fully recovering press leaves a modeled five gallons of residual loss per 8,760 oil-machine running hours at the default settings.
- In a water-soluble tank, 75% of the base loss is modeled as water evaporation. An on-shift operator or support worker uses **Read refractometer**, then **Top off**. The disperser replaces the missing components to restore 10%. An example $350 sensor can do this automatically at 90% full. Production stops at 75%.
- The **Power** and **Compressed air** cards flag capacity shortfalls for planning. **Staff & costs** controls shifts, attendance, forklift type and hourly rates. Shop service and cost figures are illustrative.

## Explore and save

Drag to orbit, right-drag to pan and scroll to zoom. **F** fits the floor. In **Walk**, use WASD, drag to look, hold Shift to run and press Escape to exit. **Cells** visits automated equipment. Robot-loaded mills have service gates. Bar feeders remain open.

Use **Route** for inspection, finishing, customer shipping or outsourcing. **Shipping** manages final QC, assembly holds and staging by work order. **Truck loads** controls the example weight budgets. **Chip yard** manages segregated bins and super sacks. One forklift shares these duties with stock transfers.

Use the shop name to switch, duplicate or create layouts. Alt+1 through Alt+9 select the first nine shops. Only the active shop advances. Saves stay in the current browser. **Save all shops** exports a collection. Open the file with the folder button on another device or when moving between the offline and hosted apps. Earlier layouts are imported with charged tanks and their existing stock.

## Build and test

The app runs in a WebGL 2 browser. Open **Foundry.html** directly for offline use. For development, use Node.js 22 and run

```sh
npm ci
npm test
npm run build
```

The build bundles Three.js, the simulation, UI and notices into **Foundry.html**. No server or API key is needed. **node checks/examples.mjs** generates sample layouts. The published copy is **docs/foundry/index.html** in the [CNC Toolbase site repository](https://github.com/gsabin86-ctrl/Cnc-tools). Update that file with the rebuilt HTML for later releases.

## Simulation limits

This is a layout game. Equipment geometry, utility budgets, staffing, yields and travel times are scenario assumptions. The delivery model uses one bundle per vendor visit, shares the forklift and trailer weight settings, and splits heavy orders. Quantities are tracked by the ledger. Visible bars, bundles, cartons and workers are representative. A 6-inch usable magazine width divided by bar diameter estimates capacity. Larger orders can accumulate on shelves without a physical rack-fit check. The model does not establish real equipment limits, safe clearances or code compliance.

Three.js and Lucide notices are embedded in the standalone HTML.
