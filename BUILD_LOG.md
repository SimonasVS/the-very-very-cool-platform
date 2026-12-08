# Build log

## First prompt

"You now need to fully read what the idea for this app is, and then research the appropriate resources and how to integrate everything. Your first task is to generate the whole backend model and infrastructure that will be responsible for the analysis, and also, you have to design the structural part of the website UI/UX. The goal of the UI/UX design: a simple way to do complex things. A simple approach, that doesn't overwhelm the user, but scales into complex solutions and gives actionable items.

The idea is to build an app that takes the input of your current business financial, logistical, and other data, in addition to the market or markets that you want to expand to, and then does research according to different business theory models, and general research done in the field, to find possible short-sightings and clear problems with that expansion. For example, a market might be known to not be willing to pay as much as other markets for a similar product, or a market doesn't accept or use certain services or products, or a market is heavily biased towards local businesses, rather than TNCs (this way foreign direct investment into a local business might be better). This, and a lot more research should be done, and then, each part of the analysis (come up with the parts) should be portrayed in a tailored and structural way. Afterwards, the platform should suggest possible fixes, that might help, or out right tell to kill this approach. This should be the best business advisor there is. Do everything in your capacity to build an Ai-integrated algorithm that gives expert opinions and actually useful actionable tips.

An insufficient input of the user should not be allowed, or the user should clearly be warned about the limitations that the analysis will have. For example, if you don't input your financial data, the algorithm might not have enough information to help you with the pricing models in other markets. The input type should be mixed between Text inputs, file inputs, multiple choice questions, etc. The input part should not be overwhelming, but should gather enough information to do quality analysis.

We will plug in Claude API.

At every step of the way, spawn design, business analyst, and UI/UX agents to see whether what you're making makes sense, whether it benefits our goal, and whether it makes the platform better. When making the full UI (do not make it yet, we'll give you examples of what style we want), integrate modern design and animation best practices to create an interactive experience that users want to come back to, and appreciate the complexity of our algorithm."

## Three biggest changes

- From market report to test plan: reviewer agents flagged that the challenge asks how to test cheaply, so every report now opens with a verdict (Go, Adapt, Test first, Kill) and the 3 riskiest assumptions, each with a cheap test, cost, days and kill line.
- From a wall of inputs to one question at a time: the Check screen became a guided flow with the Orbis mascot, and the report became visual (verdict scale, risk radar, test timeline).
- From prototype to live product: renamed Pre-Game, a B2B hero, deployed on Vercel with three replayable cases (Starbucks Australia, Walmart Germany, Home Depot China).

## What the AI got wrong and how we fixed it

- It reinvented our mascot instead of using it: we cut out the original video and made a 3D model with TRELLIS.
- Its answer formats were too big for the API ("compiled grammar is too large"): we split the verdict and upload steps into smaller calls.
- It lost source links from web search: a parser fix brought Starbucks to 21 of 27 findings sourced.
- Smaller bugs (a broken run link, a demo page error, Safari rendering, five code-review bugs): all fixed.

## Course model in the app and where the user sees it

- Rogers (compatibility, trialability): adoption meters in the report; each cheap test is linked to an attribute.
- 4Ps (position): what must change for the new market, in the verdict's fixes.
- Houde & Hill: each test in the test timeline is tagged with its prototype type.
- Jagged frontier: AI researches with sources, people judge; the Local checks screen asks 3 judgement questions before the verdict is final (Starbucks moves from Test first to Kill).
- CAGE distance: groups the six lenses on the risk radar.
