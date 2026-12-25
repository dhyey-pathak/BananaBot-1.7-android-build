package com.bananabot.app.data.model

data class PopQuizOption(val key: String, val label: String)

data class PopQuizQuestion(
    val id: String,
    val prompt: String,
    val options: List<PopQuizOption>,
    val correctKey: String,
    val winLine: String,
    val missLine: String
)

data class WildcardQuizQuestion(
    val number: Int,
    val prompt: String,
    val options: List<PopQuizOption>,
    val correctKey: String
)

data class BananaCheckQuestion(
    val prompt: String,
    val optionA: String,
    val optionB: String,
    val correctIndex: Int,
    val wrongFeedback: String
)

data class CapabilitySpotlightSpec(
    val index: String,
    val title: String,
    val copy: String,
    val spotlightTagline: String,
    val starterPrompt: String
)

data class AboutPrincipleSpec(
    val num: String,
    val title: String,
    val body: String
)

data class StickerPaletteItem(
    val id: String,
    val label: String,
    val emoji: String,
    val useThinkingPng: Boolean = false
)

object ZineCatalogs {

    val POP_QUESTIONS = listOf(
        PopQuizQuestion(
            id = "q-snack",
            prompt = "Emergency! What belongs inside a late-night BananaBot milkshake?",
            options = listOf(
                PopQuizOption("A", "M142 High Mobility Artillery Rocket System"),
                PopQuizOption("B", "Frozen bananas & milk"),
                PopQuizOption("C", "Liquid-Cooled Multi-Socket Server Motherboard VRM"),
                PopQuizOption("D", "Three unclosed curly braces")
            ),
            correctKey = "B",
            winLine = "Certified chef energy! Zero artillery was blended today.",
            missLine = "Bold flavor choice… our blender just filed a bug report!"
        ),
        PopQuizQuestion(
            id = "q-code",
            prompt = "Your app works locally but explodes in prod. What's the classic culprit?",
            options = listOf(
                PopQuizOption("A", "Orbital Kinetic Bombardment Railgun Platform"),
                PopQuizOption("B", "Autonomous Stealth Interceptor Drone Swarm"),
                PopQuizOption("C", "A missing env variable or typo"),
                PopQuizOption("D", "A haunted banana peel in node_modules")
            ),
            correctKey = "C",
            winLine = "10/10 debugger instincts. Check .env and breathe!",
            missLine = "Funny answer, but sadly prod usually just hates one missing env key."
        ),
        PopQuizQuestion(
            id = "q-yellow",
            prompt = "Which color objectively makes zine UI buttons 147% cooler?",
            options = listOf(
                PopQuizOption("A", "Banana Yellow (#F5CE42)"),
                PopQuizOption("B", "Super-Heavy Siege Howitzer Crawler Division"),
                PopQuizOption("C", "Optical Fiber Transceiver Retimer Signal Bridge"),
                PopQuizOption("D", "Sad invisible beige #fefefe")
            ),
            correctKey = "A",
            winLine = "Pure visual science. Respect the #F5CE42!",
            missLine = "Close, if by close you mean terrifying the design system!"
        ),
        PopQuizQuestion(
            id = "q-robot",
            prompt = "A clumsy robot steps on a ripe banana peel. Predict its next action:",
            options = listOf(
                PopQuizOption("A", "PCI Express Gen 5 x16 Copper Interconnect Bus"),
                PopQuizOption("B", "Heavy Armored Infantry Assault Walker Mark IV"),
                PopQuizOption("C", "Calmly refactoring CSS grid into tables"),
                PopQuizOption("D", "Legendary cartoon slip")
            ),
            correctKey = "D",
            winLine = "Physics stays undefeated! Cue the slide whistle.",
            missLine = "That robot definitely still went airborne anyway!"
        ),
        PopQuizQuestion(
            id = "q-study",
            prompt = "It's 1:30 AM and your exam is at 9 AM. What should you actually open?",
            options = listOf(
                PopQuizOption("A", "Solid-State NVMe RAID Controller Cache Array"),
                PopQuizOption("B", "Quick bullet notes, then sleep"),
                PopQuizOption("C", "A 6-hour video about medieval spoons"),
                PopQuizOption("D", "Brand new side project repo v0.0.1")
            ),
            correctKey = "B",
            winLine = "Big brain move. Rest actually helps your memory compile!",
            missLine = "Classic trap… we both know medieval spoons are tempting though."
        ),
        PopQuizQuestion(
            id = "q-reply-all",
            prompt = "You accidentally hit \"Reply All\" on a cringe message. What's the pro move?",
            options = listOf(
                PopQuizOption("A", "Throw your phone in the microwave"),
                PopQuizOption("B", "Move to Antarctica and become a penguin"),
                PopQuizOption("C", "Own it with a single banana emoji"),
                PopQuizOption("D", "Fake your own Wi-Fi outage forever")
            ),
            correctKey = "C",
            winLine = "Maximum aura recovery. A single 🍌 establishes dominance.",
            missLine = "Bold escape plan, though penguins don't even appreciate good cringe."
        ),
        PopQuizQuestion(
            id = "q-penguins-knees",
            prompt = "It's 2:14 AM and your brain suddenly asks: \"Do penguins have knees?\" What do you do?",
            options = listOf(
                PopQuizOption("A", "Ask BananaBot immediately"),
                PopQuizOption("B", "Go to sleep like a normal human (impossible)"),
                PopQuizOption("C", "Call your math teacher"),
                PopQuizOption("D", "Stare at the ceiling fan until sunrise")
            ),
            correctKey = "A",
            winLine = "Correct! Fun fact: they DO have knees, just hidden under floof.",
            missLine = "Your math teacher definitely didn't sign up for 2 AM penguin lore."
        ),
        PopQuizQuestion(
            id = "q-deadline-fuel",
            prompt = "What is the scientifically proven fuel of a student finishing an assignment 10 minutes before the deadline?",
            options = listOf(
                PopQuizOption("A", "Calm meditation"),
                PopQuizOption("B", "Panic + 3 sips of warm water"),
                PopQuizOption("C", "A well-balanced breakfast"),
                PopQuizOption("D", "Pure cosmic luck")
            ),
            correctKey = "B",
            winLine = "Peer-reviewed by every student ever at 11:50 PM!",
            missLine = "Zero mortals have ever finished a rush essay with calm meditation."
        ),
        PopQuizQuestion(
            id = "q-red-button",
            prompt = "You see a big red button labeled \"DO NOT CLICK\". Who are you?",
            options = listOf(
                PopQuizOption("A", "A responsible citizen"),
                PopQuizOption("B", "Already clicking it 3 times"),
                PopQuizOption("C", "Reading the Terms & Conditions first"),
                PopQuizOption("D", "Asking the button how its day went")
            ),
            correctKey = "B",
            winLine = "True BananaBot energy. You already heard the orphanage scream, didn't you?",
            missLine = "Nice try pretending to have impulse control on THIS site."
        ),
        PopQuizQuestion(
            id = "q-group-silence",
            prompt = "If a group chat goes dead silent right after you send a joke, what just happened?",
            options = listOf(
                PopQuizOption("A", "Everyone is crying laughing"),
                PopQuizOption("B", "You just got mentally muted for 48 hours"),
                PopQuizOption("C", "Their phones ran out of battery simultaneously"),
                PopQuizOption("D", "The Wi-Fi server exploded")
            ),
            correctKey = "B",
            winLine = "Emotional damage acknowledged. Time to drop a distraction meme!",
            missLine = "Strong cope! We've all prayed it was a synchronized phone outage."
        ),
        PopQuizQuestion(
            id = "q-browser-tabs",
            prompt = "How many open browser tabs is considered \"emotionally unstable\"?",
            options = listOf(
                PopQuizOption("A", "3 tabs"),
                PopQuizOption("B", "12 tabs"),
                PopQuizOption("C", "47 tabs where 2 are playing audio and you can't find which"),
                PopQuizOption("D", "Whatever tab shows the calculator")
            ),
            correctKey = "C",
            winLine = "Your laptop fan just sounded like a jet engine agreeing with you.",
            missLine = "Sweet summer child… 12 tabs is basically a fresh install."
        ),
        PopQuizQuestion(
            id = "q-five-minutes",
            prompt = "What does \"just 5 more minutes of scrolling\" legally translate to?",
            options = listOf(
                PopQuizOption("A", "5 literal minutes"),
                PopQuizOption("B", "1 hour and 42 minutes"),
                PopQuizOption("C", "You wake up in 2029"),
                PopQuizOption("D", "Learning how to make concrete in the jungle")
            ),
            correctKey = "B",
            winLine = "Time dilation is real and algorithms hold the stopwatch.",
            missLine = "Honestly concrete tutorials DO hit weird at 3 AM, fair guess."
        ),
        PopQuizQuestion(
            id = "q-first-try",
            prompt = "Your code works on the first try. What should you do?",
            options = listOf(
                PopQuizOption("A", "Celebrate loudly"),
                PopQuizOption("B", "Be deeply suspicious and check for ghosts"),
                PopQuizOption("C", "Print it and frame it on the wall"),
                PopQuizOption("D", "Delete one semicolon just to feel something")
            ),
            correctKey = "B",
            winLine = "Senior dev instinct unlocked! You're probably editing the wrong file.",
            missLine = "Careful—celebrating early wakes up the hidden prod bug immediately."
        ),
        PopQuizQuestion(
            id = "q-mythical-charger",
            prompt = "Which mythical creature is rarer than a unicorn?",
            options = listOf(
                PopQuizOption("A", "A dragon"),
                PopQuizOption("B", "A friend who returns your charger"),
                PopQuizOption("C", "A calm Monday morning"),
                PopQuizOption("D", "A pencil you didn't lose in 2 days")
            ),
            correctKey = "B",
            winLine = "That charger has legally changed citizenships three times by now.",
            missLine = "Dragons are believable. Returned chargers? Pure fantasy."
        ),
        PopQuizQuestion(
            id = "q-omw-bed",
            prompt = "You say \"On my way!\" while still in bed. How far away are you?",
            options = listOf(
                PopQuizOption("A", "2 minutes"),
                PopQuizOption("B", "15 minutes"),
                PopQuizOption("C", "Emotionally in another zip code"),
                PopQuizOption("D", "Haven't even found my left sock")
            ),
            correctKey = "D",
            winLine = "The left sock dimension remains undefeated.",
            missLine = "2 minutes?! Respectfully, the blanket still has full custody of you."
        ),
        PopQuizQuestion(
            id = "q-opposite-monkey",
            prompt = "What is the official opposite of \"Monkey Terms\"?",
            options = listOf(
                PopQuizOption("A", "Corporate email jargon (\"Per my last email...\")"),
                PopQuizOption("B", "Banana Terms"),
                PopQuizOption("C", "Whispering loudly"),
                PopQuizOption("D", "Caveman grunts")
            ),
            correctKey = "A",
            winLine = "Zero throat-clearing detected! May we never 'circle back' again.",
            missLine = "Close, but nothing freezes a room quite like 'Per my last email...'"
        ),
        PopQuizQuestion(
            id = "q-forget-room",
            prompt = "When you walk into a room and instantly forget why you went in, what happened?",
            options = listOf(
                PopQuizOption("A", "Someone canceled your action in the Sims"),
                PopQuizOption("B", "Gravity glitched"),
                PopQuizOption("C", "The room ate your thoughts"),
                PopQuizOption("D", "You unlocked a secret side quest")
            ),
            correctKey = "A",
            winLine = "The invisible cursor clicked X right at the doorway!",
            missLine = "Honestly the doorway tax claims another innocent memory every day."
        ),
        PopQuizQuestion(
            id = "q-mcq-strategy",
            prompt = "Best strategy when you don't know the answer to a multiple-choice question?",
            options = listOf(
                PopQuizOption("A", "Pick C and pray to the universe"),
                PopQuizOption("B", "Invent option E in the margins"),
                PopQuizOption("C", "Draw a tiny banana next to it"),
                PopQuizOption("D", "Stare at the smartest kid's aura")
            ),
            correctKey = "A",
            winLine = "Statistically questionable, spiritually rock solid.",
            missLine = "Inventing option E shows guts, though the grader might disagree."
        ),
        PopQuizQuestion(
            id = "q-delete-chat",
            prompt = "What happens if you delete a chat thread on BananaBot?",
            options = listOf(
                PopQuizOption("A", "It quietly disappears"),
                PopQuizOption("B", "BananaBot interrogates you about the evidence"),
                PopQuizOption("C", "Your toaster judges you"),
                PopQuizOption("D", "Nothing, chats are eternal")
            ),
            correctKey = "B",
            winLine = "You've met the detective sticker! Nothing leaves without a confession.",
            missLine = "Oh it definitely does NOT go quietly around here…"
        ),
        PopQuizQuestion(
            id = "q-teen-fear",
            prompt = "Which sound strikes the most fear into a teenager's soul?",
            options = listOf(
                PopQuizOption("A", "Thunder"),
                PopQuizOption("B", "\"We need to talk\" + full name"),
                PopQuizOption("C", "Low battery at 2%"),
                PopQuizOption("D", "A sneeze in a silent exam hall")
            ),
            correctKey = "B",
            winLine = "Instant boss music! Suddenly you're reviewing every decision since 2019.",
            missLine = "Scary, yes, but the middle name combo is instant heart-rate 180 BPM."
        ),
        PopQuizQuestion(
            id = "q-president",
            prompt = "If BananaBot became president, what would its first law be?",
            options = listOf(
                PopQuizOption("A", "Free Wi-Fi and mandatory nap breaks"),
                PopQuizOption("B", "Ban Mondays forever"),
                PopQuizOption("C", "Everyone must use comic sans"),
                PopQuizOption("D", "Taxes paid in memes")
            ),
            correctKey = "A",
            winLine = "A landslide 100% victory! Nap pods deployed nationwide.",
            missLine = "Solid campaign promise, just slightly behind mandatory naps."
        ),
        PopQuizQuestion(
            id = "q-terms-checkbox",
            prompt = "What is the real purpose of the \"Terms & Conditions\" checkbox?",
            options = listOf(
                PopQuizOption("A", "Legal protection"),
                PopQuizOption("B", "World's fastest speedrun click"),
                PopQuizOption("C", "Reading practice"),
                PopQuizOption("D", "Summoning a lawyer")
            ),
            correctKey = "B",
            winLine = "Any% Glitched World Record: 0.18 seconds without blinking.",
            missLine = "Nobody on Earth has ever read past paragraph 2 voluntarily."
        ),
        PopQuizQuestion(
            id = "q-trust-me-bro",
            prompt = "Your friend says \"trust me bro\" before giving life advice. What's the accuracy rate?",
            options = listOf(
                PopQuizOption("A", "100% peer-reviewed"),
                PopQuizOption("B", "50% genius, 50% jail time"),
                PopQuizOption("C", "0% but 100% entertaining"),
                PopQuizOption("D", "Depends on what they ate")
            ),
            correctKey = "B",
            winLine = "Flip a coin—either a billion-dollar idea or a legendary story.",
            missLine = "Respect the optimism, still maybe keep a lawyer on speed dial."
        ),
        PopQuizQuestion(
            id = "q-what-is-zine",
            prompt = "What is a Zine, in BananaBot's humble opinion?",
            options = listOf(
                PopQuizOption("A", "A boring textbook"),
                PopQuizOption("B", "A scrappy DIY pocket magazine with zero corporate stiffness"),
                PopQuizOption("C", "A fancy French cheese"),
                PopQuizOption("D", "A secret government file")
            ),
            correctKey = "B",
            winLine = "Stapled with love, tape, and suspiciously high yellow highlighter levels!",
            missLine = "Mmm, French cheese sounds great, but you're literally standing inside a Zine!"
        ),
        PopQuizQuestion(
            id = "q-call-china",
            prompt = "Who is most likely to trigger the \"Do Not Click\" button twice AND call China?",
            options = listOf(
                PopQuizOption("A", "A monk"),
                PopQuizOption("B", "Literally you right now"),
                PopQuizOption("C", "A very polite toaster"),
                PopQuizOption("D", "Someone who reads manuals")
            ),
            correctKey = "B",
            winLine = "Baddie Bad Boy energy confirmed! Your phone linging right now.",
            missLine = "Don't look around—the mirror already snitched on you."
        )
    )

    val WAKEUP_LINES = listOf(
        "Are you alive bruh? You slept or what?",
        "Bro evaporated mid-session. Did your Wi-Fi pass away or did you?",
        "Hello?? Earth to user. Blink twice if the screen is still attached to your hand.",
        "Bro went AFK so hard even the bananas started aging.",
        "Did you fall asleep on the phone or are you telepathically typing right now?",
        "Silence detected. Either you're a master thinker or you're snoring in 4K.",
        "Yo, I'm not a screensaver. Poke me or type something before I start charging rent.",
        "Bro stared into the void and the void asked what took so long.",
        "Checking pulse... still breathing? Good. Now stop zoning out and ask something wild.",
        "You left me hanging longer than a group chat after a bad joke.",
        "Did you go touch grass or did you get pulled into a side quest?",
        "Wake up, bestie—your attention span just hit a red light.",
        "Bro went on airplane mode mentally while still holding the phone.",
        "Are we meditating, napping, or pretending to work?",
        "I waited so long my thinking-face sticker grew a beard.",
        "Knock knock. Anyone home in that skull or is it strictly echo in there?",
        "Bro paused life without pressing pause on the tab.",
        "If you're sleeping, at least snore to a beat. Otherwise, type something!",
        "Long time no see—it has been literally 45 seconds.",
        "Did your brain buffer at 99% or did you just forget what you opened me for?",
        "Warning: Extreme inactivity detected. Side effects include mild BananaBot sass.",
        "Alright, break's over—back to chaos, questions, or pressing buttons you shouldn't.",
        "Bro went AFK mid-vibe. Blink twice if you're still awake.",
        "BananaBot is staring at you waiting... say something wild.",
        "Hello?? Earth to human — the peels are getting cold!"
    )

    val RANDOM_WAKEUP_PROMPTS = listOf(
        "Explain quantum tunneling using only bananas, skateboards, and mild panic.",
        "Pitch me a ridiculous weekend app idea I could actually build in 2 hours.",
        "Give me 3 brutally honest study hacks that actually beat procrastination.",
        "Write a dramatic movie trailer monologue about forgetting a semicolon in prod.",
        "Compare two wildly different ways to learn TypeScript fast — keep it punchy.",
        "Invent a fake scientific law about why cables always tangle inside pockets."
    )

    val DELETE_INTERROGATIONS = listOf(
        "Deleting the evidence already? What did you ask me, bro?",
        "Whoa, burning the chat logs? Should I be worried or impressed?",
        "Why are we wiping this, bruh? Did the homework get too real?",
        "Shredding the files before anyone sees, huh? Respect.",
        "Vanishing this chat into the void? No witnesses?"
    )

    val POST_DELETE_TOASTS = listOf(
        "Gone. I didn't see anything.",
        "Shredded cleanly. Your secret stays between us and zero clouds.",
        "Poof! Evidence recycled into banana compost.",
        "Wiped. Alibi officially spotless."
    )

    val BANANA_CHECKS = listOf(
        BananaCheckQuestion("What colour is a banana?", "Blue", "Yellow", 1, "Nice try bruh, try again."),
        BananaCheckQuestion("What do monkeys love most?", "Bananas", "Homework", 0, "Wrong snack! Try again."),
        BananaCheckQuestion("What should you peel before eating a banana?", "The peel", "The phone", 0, "Nope, potassium denied! Try again."),
        BananaCheckQuestion("Which one grows on a banana plant?", "Wi-Fi routers", "Bananas", 1, "Bruh really? Try again.")
    )

    val WILDCARD_QUESTIONS = listOf(
        WildcardQuizQuestion(
            1,
            "What one-word fruit does a vision AI spot first in a bowl of yellow snacks?",
            listOf(
                PopQuizOption("A", "Banana"),
                PopQuizOption("B", "M142 High Mobility Artillery Rocket System"),
                PopQuizOption("C", "Pedro Pascal"),
                PopQuizOption("D", "Non-Volatile Dual In-Line Memory Module")
            ),
            "A"
        ),
        WildcardQuizQuestion(
            2,
            "Which one-word action does a banana peel do best when a clumsy robot steps on it?",
            listOf(
                PopQuizOption("A", "Slip"),
                PopQuizOption("B", "Heavy Armored Infantry Assault Walker Mark IV"),
                PopQuizOption("C", "Shakira"),
                PopQuizOption("D", "PCI Express Gen 5 x16 Copper Interconnect Bus")
            ),
            "A"
        ),
        WildcardQuizQuestion(
            3,
            "What one-word color does an AI most often guess for a ripe banana?",
            listOf(
                PopQuizOption("A", "Yellow"),
                PopQuizOption("B", "Orbital Kinetic Bombardment Railgun Platform"),
                PopQuizOption("C", "MrBeast"),
                PopQuizOption("D", "Liquid-Cooled Multi-Socket Server Motherboard VRM")
            ),
            "A"
        ),
        WildcardQuizQuestion(
            4,
            "What one-word snack does a blender AI make when you toss in milk and bananas?",
            listOf(
                PopQuizOption("A", "Smoothie"),
                PopQuizOption("B", "Super-Heavy Siege Howitzer Crawler Division"),
                PopQuizOption("C", "Zendaya"),
                PopQuizOption("D", "Solid-State NVMe RAID Controller Cache Array")
            ),
            "A"
        ),
        WildcardQuizQuestion(
            5,
            "Which one-word word describes what you do to a banana before taking a bite?",
            listOf(
                PopQuizOption("A", "Peel"),
                PopQuizOption("B", "Autonomous Stealth Interceptor Drone Swarm"),
                PopQuizOption("C", "Shah Rukh Khan"),
                PopQuizOption("D", "Optical Fiber Transceiver Retimer Signal Bridge")
            ),
            "A"
        )
    )

    val WILDCARD_FAIL_LINES = listOf(
        "Whoa there, chief — our banana detector just spit out its coffee!",
        "Plot twist: at least one of those answers is definitely NOT snack-certified.",
        "Close… if by close you mean confusing produce with heavy hardware!",
        "The kitchen AI says nice try, but give those answers another peel."
    )

    val CAPABILITY_SPOTLIGHT_DATA = listOf(
        CapabilitySpotlightSpec(
            index = "01",
            title = "Multi-step reasoning & math",
            copy = "so that you stop getting those C's in maths anymore",
            spotlightTagline = "Breaks tricky questions into clean, verifiable steps before stamping the final answer.",
            starterPrompt = "Walk me step by step through solving a tricky algebra word problem and double-check the answer."
        ),
        CapabilitySpotlightSpec(
            index = "02",
            title = "Code & debugging",
            copy = "Its got complete runnable snippets with syntax highlighting, edge- case checks, and clean shiny copy buttons, (ignore if u don't undertand it",
            spotlightTagline = "Spots sneaky bugs fast and hands you clean, copy-ready snippets with zero guesswork.",
            starterPrompt = "Show me a common JavaScript bug, explain why it breaks, and give me the clean fixed snippet."
        ),
        CapabilitySpotlightSpec(
            index = "03",
            title = "Multilingual & casual intent",
            copy = "My dawg here reads Hindi, English, Hinglish and of course.. Da slang of da hood!",
            spotlightTagline = "Switch languages or slang mid-sentence — BananaBot still catches the exact vibe.",
            starterPrompt = "Explain what APIs are in Hinglish like a chill friend texting me before an exam."
        ),
        CapabilitySpotlightSpec(
            index = "04",
            title = "Persistent chat history",
            copy = "It saves and remembers convos unlike my friends who didn't even remember my birthday :(",
            spotlightTagline = "Every thread stays neatly filed away so you can pick up right where you left off.",
            starterPrompt = "Give me 3 fun ideas for naming and organizing my saved chat threads."
        ),
        CapabilitySpotlightSpec(
            index = "05",
            title = "Real-time streaming replies",
            copy = "Watch those tokens stream live as Gemini writes. If ur poor like me then stop generation early or just regenerate whenever you want a fresh take",
            spotlightTagline = "Replies flow in live word by word — stop early or reroll a fresh angle anytime.",
            starterPrompt = "Give me a super punchy 4-bullet pitch for a midnight shawarma truck."
        ),
        CapabilitySpotlightSpec(
            index = "06",
            title = "Clear, honest writing",
            copy = "This bad boy can give you clean essays, sumaries, zine editorials (short articles/opinions) and research comparisons that skip the \"Corporate throat clearing\".",
            spotlightTagline = "Cuts fluffy filler straight out so the sharp, useful takeaway lands immediately.",
            starterPrompt = "Rewrite this corporate fluff into one blunt, human sentence: 'We are synergistically leveraging core competencies to optimize outcomes.'"
        )
    )

    val ABOUT_PRINCIPLES = listOf(
        AboutPrincipleSpec(
            num = "01",
            title = "Intent over perfection",
            body = "Understand what you actually mean even when spelling, punctuation, slang, transliteration, or mixed-language phrasing is messy."
        ),
        AboutPrincipleSpec(
            num = "02",
            title = "Take difficult prompts seriously",
            body = "It can break the long and boring tasks to simple and clear parts cuz it knows me and you only understand monkey terms"
        ),
        AboutPrincipleSpec(
            num = "03",
            title = "Honesty about limits",
            body = "Don't you ever invent your own sources,citations,test results or live web access.. NEVER EVER RAGEBAIT IT.. (cuz it's kina dumb and it lowkey falls for it then you'll sue me so I would be waiting under ur bed tonight). Just separate the facts,estimates,assumptions and opinions cleanly."
        ),
        AboutPrincipleSpec(
            num = "04",
            title = "Context continuity",
            body = "Track the active thread across turns using server-side interaction chains , with automatic local transcript recovery if a chain expires. (ask BananaBot what it means if it sounds too geeked out)"
        ),
        AboutPrincipleSpec(
            num = "05",
            title = "Distinctive personality, zero noise",
            body = "Warm, sharp, and occasionally playful on the wrapper—while keeping serious technical or analytical answers crisp and direct."
        ),
        AboutPrincipleSpec(
            num = "06",
            title = "Safe, private architecture",
            body = "All Gemini API requests run strictly on the server with your key stored outside the browser, paired with input validation and rate limiting."
        )
    )

    val FORBIDDEN_REACTIONS = listOf(
        "Bro... I literally wrote DO NOT PRESS and you clicked instantly.",
        "Prophecy: your next bug will be a single missing comma.",
        "Certified rebel energy! Here's a virtual banana peel.",
        "Nothing exploded. Wait — check your posture though.",
        "Okay fine, you win curiosity points. Drink some water!"
    )

    val SHOWER_THOUGHTS = listOf(
        "Your stomach thinks all potatoes are mashed.",
        "Every bug you fix today is future-you writing a thank-you note.",
        "Sleep is just clearing your brain's RAM cache.",
        "The word 'short' is longer than the word 'long'.",
        "Ctrl+Z is the closest thing humans have to time travel."
    )

    val FORTUNES = listOf(
        "Today's code compiles on the second try — and that's practically magic.",
        "A weird snack combo will unlock a genius idea tonight.",
        "Skip perfectionism for 20 minutes and ship the fun version.",
        "Someone is going to laugh hard at something you send today.",
        "Your phone charger is right where you forgot to look."
    )

    val MASHUP_A = listOf("Medieval", "Cyberpunk", "Sleep-deprived", "Tiny", "Overly dramatic", "Caffeinated")
    val MASHUP_B = listOf("banana farmer", "React hook", "pigeon CEO", "calculator", "study playlist", "time traveler")
    val MASHUP_C = listOf("explaining recursion", "ordering shawarma", "surviving finals week", "pitching a startup", "fixing CSS centering")

    val STICKER_PALETTE = listOf(
        StickerPaletteItem("banana", "Banana Stamp", "🍌"),
        StickerPaletteItem("thinking", "Thonk Sticker", "🤔", useThinkingPng = true),
        StickerPaletteItem("fire", "Heat Check", "🔥"),
        StickerPaletteItem("mindblown", "Galaxy Brain", "🤯"),
        StickerPaletteItem("shawarma", "Midnight Shawarma", "🌯"),
        StickerPaletteItem("tape", "Duct Tape Fix", "🩹"),
        StickerPaletteItem("star", "Gold Star", "⭐"),
        StickerPaletteItem("pin", "Zine Pin", "📌")
    )

    val DIAGNOSTICS_ROWS = listOf(
        "BANANA RESERVES" to "98.4% (Peak Ripeness)",
        "CORNY JOKE ENGINE" to "OVERCLOCKED @ 3:00 AM",
        "SHAWARMA COOLDOWN" to "Be Habibi · Ready",
        "MONKEY TERMS COMPILER" to "Online (Zero Corporate Fluff)",
        "PRODUCER DHYEY BLESSING" to "Verified ✓ Jai baba Dhyey ki!",
        "ORPHANAGE ALARM GUARD" to "DO NOT TOUCH RED BUTTON",
        "TELE-MANAS 14416 SHIELD" to "HARD-CODED & IMMUTABLE"
    )
}
