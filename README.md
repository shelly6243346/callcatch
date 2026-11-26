# CallCatch

CallCatch is an AI front desk for small home-service businesses. It turns a missed call into a qualified, booked job: a text back, the questions a dispatcher would ask, and a place on the board. The starting trades are HVAC, plumbing, roofing, and electrical, especially shops of one to ten people.

## Pain point

The person who should answer the phone is often the person on the tools. In a one-truck shop the owner is under a sink, on a roof, or in a crawl space when the call comes in. Voicemail does not book the job. The homeowner calls the next name on the list, and the shop never sees the lead.

The calls that do get a callback are mixed together. A seasonal tune-up and a burst pipe leave the same blinking light. Drive time goes to work that was never in the service area, or that the customer was never going to approve at the book rate. A real emergency waits until morning because it sat in the same pile as a quote request.

## Target users

Owner-operators and small crews of 1–10 people in HVAC, plumbing, roofing, and electrical. The buyer is the owner who is still the dispatcher. They already have a price for a diagnostic, a line they will not drive past, and a phone number the customer should reach when a pipe lets go. They do not have a receptionist, and they are not trying to replace the whole phone system on day one.

## Why it's fundable now

Vertical AI that does one workflow, end to end, is where early revenue is showing up in the current YC batch. Home-services reception is already one of those workflows.

Eight Capital’s November 20, 2026 spotlight, [“YC F26 Seed Spotlight: Narrow Wedges, Real Revenue”](https://www.eightcapital.com/spotlight/seed-spotlight-y-combinator-f26-week-10), puts it this way: “The general-purpose assistant is no longer the interesting part of the AI story. This week's picks each choose one job and go deep on it: building a game, trading a market, drafting a contract, proving a piece of code correct, answering a plumber's phone.” The same piece says: “An AI that handles the legal work and brings in vetted lawyers for hard cases, and a receptionist that sends emergencies to the owner, both promise a result and build in a person for the exceptions.”

That article’s note on YC F26 company Rezora IO calls it a “Shopify for AI voice agents,” “starting with AI receptionists for HVAC, plumbing, roofing, and other home service businesses.” Eight Capital writes that the agent “answers questions using the business's own prices and policies, qualifies jobs, books them on the calendar, and routes emergencies like burst pipes straight to the owner.” It also says setup “takes about 10 minutes and the plan is $589 a month,” and that “The company reports 40+ businesses live, 20% week-over-week growth since launch, and $23K in monthly recurring revenue as of November 17 (company-reported).”

Those figures are Rezora’s, and they are company-reported, which is how Eight Capital labels them. They are not CallCatch’s numbers. They matter because shops in these trades are already paying for a receptionist that knows the price book and hands a burst pipe to a person.

Earlier in the batch, Eight Capital’s September 24, 2026 piece, [“YC F26 Seed Spotlight: 92 Companies, A Bigger Picture”](https://www.eightcapital.com/spotlight/seed-spotlight-y-combinator-f26-week-2), says “Vertical AI agents are getting narrower, not broader.” It describes a batch “full of agents built for one specific professional workflow end to end,” and a pattern that “favors founders who've picked one workflow inside one regulated or service-heavy industry and gone deep, rather than building a horizontal tool for many industries at once.”

The [Extruct AI YC F26 company list](https://www.extruct.ai/data-room/ycombinator-companies-f26/) shows the same shape in other service businesses. It describes Covera as “AI agents for insurance brokers handling intake, quoting, claims,” and Lark as “Specialized AI agents for wholesale distributor operations.”

CallCatch is the lighter wedge of that idea: text first, rather than a voice agent, for a shop of one to ten people that is not going to start on a $589 plan. The desk answers from the shop’s own hours, service area, and price list, and it keeps the owner on emergencies. This prototype does not call a model. Rules in the browser write the text-back. Next steps are real telephony (for example Twilio) and a live language model, with the same guardrail: emergencies still reach a person.

## How to run

Open `index.html` in a browser. That works from a local folder (`file://`) and when the site is hosted.

The pages are also at [https://shelly6243346.github.io/callcatch/](https://shelly6243346.github.io/callcatch/).

From the landing page, open the product (`app.html`). The sample shop is Alder & Co., and the screen is labeled sample data. “Simulate a missed call” runs a new text-back. “Reset sample data” restores the original shop. The waitlist and the desk are stored in this browser’s localStorage. There is no build step and no server.

## Next steps

- Connect a real missed-call and SMS path (for example Twilio) so a missed call on the shop’s number opens a lead and the text-back actually sends.
- Replace the rule-based replies with a language model that may answer only from the shop’s hours, service area, price list, and policies.
- Notify the owner on a real channel when a lead is flagged as an emergency.
- Sync booked windows to the calendar the crew already uses.
- Add accounts when more than one person needs the board. This prototype stays in one browser on purpose.

## Screenshot

![CallCatch sample desk: calls caught, jobs booked, and estimated revenue from the sample shop](docs/screenshot.png)
