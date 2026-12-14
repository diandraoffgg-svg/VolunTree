import { t } from "./i18n.js";
export const causes = [
    { slug: "environment", name: t("Environment & Sustainability"), color: "#548358", description: t("Help protect the places we share, from local green spaces to our coastlines.") },
    { slug: "education", name: t("Education & Mentoring"), color: "#d5a13c", description: t("Make space for someone to learn, grow in confidence, and discover what they can do.") },
    { slug: "health", name: t("Health & Wellbeing"), color: "#4b93ba", description: t("Support healthier communities through care, connection, and everyday wellbeing.") },
    { slug: "animals", name: t("Animal Welfare"), color: "#9970b9", description: t("Give animals a safer, kinder world through practical care and advocacy.") },
    { slug: "humanitarian", name: t("Humanitarian Aid"), color: "#d17d5b", description: t("Stand alongside people facing difficult circumstances and help meet real needs.") }
];

export const questions = [
    {
        key: "category", title: t("What kind of change would make you proud?"),
        hint: t("Choose up to three, starting with the one closest to your heart. Select an answer again to remove it."),
        options: [
            ["environment", t("A greener place for all of us"), t("Restore nature, reduce waste, and care for our planet.")],
            ["education", t("Someone discovering their potential"), t("Share knowledge and help another person find their confidence.")],
            ["health", t("People feeling cared for"), t("Bring comfort, connection, and healthier habits to a community.")],
            ["animals", t("A safer world for animals"), t("Support rescue, protection, and the care animals deserve.")],
            ["humanitarian", t("A helping hand when life gets difficult"), t("Show up for people who need essential support.")]
        ]
    },
    {
        key: "scope", title: t("Where do you imagine your kindness reaching?"),
        hint: t("Think about the communities you would love to connect with."),
        options: [
            ["local", t("Close to home, where I can see change grow"), t("Discover local opportunities and connect with your community.")],
            ["global", t("Across borders, with new perspectives"), t("Explore opportunities with an international scope.")],
            ["", t("Wherever I can make a difference"), t("Keep both local and global opportunities open.")]
        ]
    },
    {
        key: "age", title: t("Which starting point feels right for you?"),
        hint: t("This helps us show a suitable age group. Always check the event’s exact age requirements."),
        options: [
            ["teen", t("I’m growing my confidence as a young volunteer"), t("Show teenager-friendly opportunities, generally for ages 13–17.")],
            ["adult", t("I’m 18 or older and ready for an adult team"), t("Show opportunities listed for adults only.")],
            ["", t("I’d like to explore the age requirements myself"), t("Show all age groups so I can check each event.")]
        ]
    },
    {
        key: "funding", title: t("What would help you say yes to an opportunity?"),
        hint: t("Choose the kind of financial support that would make getting involved easier."),
        options: [
            ["free", t("Giving my time without a participation fee"), t("Free opportunities. Travel or personal expenses may still apply.")],
            ["fully_funded", t("Having the main costs covered"), t("Fully funded opportunities. Check what each organizer includes.")],
            ["partially_funded", t("Sharing the costs with some support"), t("Partially funded opportunities.")],
            ["", t("I’m open to exploring the options"), t("Show every funding type.")]
        ]
    },
    {
        key: "participation", title: t("How do you feel most connected when helping?"),
        hint: t("Picture the way you would enjoy showing up for a team."),
        options: [
            ["offline", t("Side by side, making things happen"), t("In-person events and hands-on activities.")],
            ["online", t("From my own space, connected by a shared purpose"), t("Online opportunities you can join remotely.")],
            ["hybrid", t("A little of both worlds"), t("Hybrid opportunities with online and in-person participation.")],
            ["", t("I’m happy to try different ways"), t("Keep every event format open.")]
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
    if (!validAnswers(answers)) throw new Error(t("Please answer all five questions."));
    const weights = { 1: [100], 2: [70, 30], 3: [60, 25, 15] }[answers.category.length];
    return Object.fromEntries(causes.map(cause => [cause.slug,
        weights[answers.category.indexOf(cause.slug)] || 0]));
}

export function volunteerLink(answers) {
    if (!validAnswers(answers)) throw new Error(t("Please answer all five questions."));
    const params = new URLSearchParams({ category: answers.category[0] });
    for (const question of questions.slice(1)) {
        if (answers[question.key]) params.set(question.key, answers[question.key]);
    }
    return "./volunteers.html?" + params;
}
