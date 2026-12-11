export const causes = [
    { slug: "environment", name: "Environment & Sustainability", color: "#548358", description: "Help protect the places we share, from local green spaces to our coastlines." },
    { slug: "education", name: "Education & Mentoring", color: "#d5a13c", description: "Make space for someone to learn, grow in confidence, and discover what they can do." },
    { slug: "health", name: "Health & Wellbeing", color: "#4b93ba", description: "Support healthier communities through care, connection, and everyday wellbeing." },
    { slug: "animals", name: "Animal Welfare", color: "#9970b9", description: "Give animals a safer, kinder world through practical care and advocacy." },
    { slug: "humanitarian", name: "Humanitarian Aid", color: "#d17d5b", description: "Stand alongside people facing difficult circumstances and help meet real needs." }
];

export const questions = [
    {
        key: "category", title: "What kind of change would make you proud?",
        hint: "Choose up to three, starting with the one closest to your heart. Select an answer again to remove it.",
        options: [
            ["environment", "A greener place for all of us", "Restore nature, reduce waste, and care for our planet."],
            ["education", "Someone discovering their potential", "Share knowledge and help another person find their confidence."],
            ["health", "People feeling cared for", "Bring comfort, connection, and healthier habits to a community."],
            ["animals", "A safer world for animals", "Support rescue, protection, and the care animals deserve."],
            ["humanitarian", "A helping hand when life gets difficult", "Show up for people who need essential support."]
        ]
    },
    {
        key: "scope", title: "Where do you imagine your kindness reaching?",
        hint: "Think about the communities you would love to connect with.",
        options: [
            ["local", "Close to home, where I can see change grow", "Discover local opportunities and connect with your community."],
            ["global", "Across borders, with new perspectives", "Explore opportunities with an international scope."],
            ["", "Wherever I can make a difference", "Keep both local and global opportunities open."]
        ]
    },
    {
        key: "age", title: "Which starting point feels right for you?",
        hint: "This helps us show a suitable age group. Always check the event’s exact age requirements.",
        options: [
            ["teen", "I’m growing my confidence as a young volunteer", "Show teenager-friendly opportunities, generally for ages 13–17."],
            ["adult", "I’m 18 or older and ready for an adult team", "Show opportunities listed for adults only."],
            ["", "I’d like to explore the age requirements myself", "Show all age groups so I can check each event."]
        ]
    },
    {
        key: "funding", title: "What would help you say yes to an opportunity?",
        hint: "Choose the kind of financial support that would make getting involved easier.",
        options: [
            ["free", "Giving my time without a participation fee", "Free opportunities. Travel or personal expenses may still apply."],
            ["fully_funded", "Having the main costs covered", "Fully funded opportunities. Check what each organizer includes."],
            ["partially_funded", "Sharing the costs with some support", "Partially funded opportunities."],
            ["", "I’m open to exploring the options", "Show every funding type."]
        ]
    },
    {
        key: "participation", title: "How do you feel most connected when helping?",
        hint: "Picture the way you would enjoy showing up for a team.",
        options: [
            ["offline", "Side by side, making things happen", "In-person events and hands-on activities."],
            ["online", "From my own space, connected by a shared purpose", "Online opportunities you can join remotely."],
            ["hybrid", "A little of both worlds", "Hybrid opportunities with online and in-person participation."],
            ["", "I’m happy to try different ways", "Keep every event format open."]
        ]
    }
];

export function validAnswers(answers) {
    return Array.isArray(answers?.category) && answers.category.length > 0 &&
        answers.category.length <= 3 && new Set(answers.category).size === answers.category.length &&
        answers.category.every(slug => causes.some(cause => cause.slug === slug)) &&
        questions.slice(1).every(question => question.options.some(([value]) => value === answers[question.key]));
}

export function scoreAnswers(answers) {
    if (!validAnswers(answers)) throw new Error("Please answer all five questions.");
    const weights = { 1: [100], 2: [70, 30], 3: [60, 25, 15] }[answers.category.length];
    return Object.fromEntries(causes.map(cause => [cause.slug,
        weights[answers.category.indexOf(cause.slug)] || 0]));
}

export function volunteerLink(answers) {
    if (!validAnswers(answers)) throw new Error("Please answer all five questions.");
    const params = new URLSearchParams({ category: answers.category[0] });
    for (const question of questions.slice(1)) {
        if (answers[question.key]) params.set(question.key, answers[question.key]);
    }
    return "./volunteers.html?" + params;
}
