import { sequelize } from "./config/database.js";
import { env } from "./config/env.js";
import { Listing, Reservation, User } from "./models/index.js";
import type { ListingStatus } from "./models/Listing.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const daysFromNow = (days: number) => new Date(Date.now() + days * DAY_MS);

type Person = { user: User; city: string };

type Seed = {
  title: string;
  description: string;
  tags: string[];
  days: number;
  owner: Person;
  status?: ListingStatus;
};

// Deletes ALL data and inserts the same test data every time.
// Ids start at 1 again, so tests can rely on them.
// One listing = one pickup by one person. More to give away = more listings.
export async function seedDatabase() {
  if (env.NODE_ENV === "production") {
    throw new Error("Refusing to seed in production");
  }

  await sequelize.sync();
  await sequelize.query(
    "TRUNCATE TABLE reservations, listings, users RESTART IDENTITY CASCADE",
  );

  // Every person lives in one city. A listing always gets its owner's city.
  const person = async (name: string, city: string): Promise<Person> => ({
    user: await User.create({
      name,
      email: `${name.toLowerCase()}@example.com`,
      auth0Id: `auth0|seed-${name.toLowerCase()}`,
    }),
    city,
  });

  const anna = await person("Anna", "Stockholm");
  const erik = await person("Erik", "Stockholm");
  const lena = await person("Lena", "Stockholm");
  const sara = await person("Sara", "Malmö");
  const johan = await person("Johan", "Malmö");
  const omar = await person("Omar", "Göteborg");
  const maria = await person("Maria", "Göteborg");
  const karin = await person("Karin", "Uppsala");

  const listings: Seed[] = [
    // 1-16 are visible in the public list
    {
      title: "Risgrynsgröt från ICA, 6 förpackningar",
      description:
        "Jag handlade en Too Good To Go-kasse och fick massor med risgrynsgröt. Lite väl mycket av det goda, haha. Sex oöppnade förpackningar. Jag bor på Luthagen.",
      tags: ["vegetariskt", "mejeri"],
      days: 9,
      owner: karin,
    },
    {
      title: "Risifrutti, 10 st",
      description:
        "10 st risifrutti, oöppnade och kylda. Kungsholmen, nära Fridhemsplan. Hämtas efter kl 17.",
      tags: ["vegetariskt", "mejeri"],
      days: 12,
      owner: erik,
    },
    {
      title: "Tårtbotten från ICA, 2 st",
      description:
        "Hej! Köpte två tårtbottnar till en bakning som aldrig blev av, så de ligger kvar oöppnade. Jag bor på Limhamn men kan gärna möta upp vid Triangeln om det är smidigare för dig.",
      tags: ["bakning", "vegetariskt"],
      days: 20,
      owner: sara,
    },
    {
      title: "Äpplen, ca 5 kg",
      description:
        "Vårt äppelträd har gett rikligt i år. En kasse med ca 5 kg äpplen, något sura och utmärkta till paj eller mos. Du är välkommen till Mölndal, nära Kvarnbyn.",
      tags: ["frukt", "vegan"],
      days: 5,
      owner: omar,
    },
    {
      title: "Äpplen, ca 5 kg",
      description:
        "Vårt äppelträd har gett rikligt i år. En kasse med ca 5 kg äpplen, något sura och utmärkta till paj eller mos. Du är välkommen till Mölndal, nära Kvarnbyn.",
      tags: ["frukt", "vegan"],
      days: 5,
      owner: omar,
    },
    {
      title: "Äpplen, ca 5 kg",
      description:
        "Vårt äppelträd har gett rikligt i år. En kasse med ca 5 kg äpplen, något sura och utmärkta till paj eller mos. Du är välkommen till Mölndal, nära Kvarnbyn.",
      tags: ["frukt", "vegan"],
      days: 5,
      owner: omar,
    },
    {
      title: "Bananer, ca 2 kg",
      description:
        "Ca 2 kg bananer. Fläckiga men fullt ätbara, bra till bananbröd eller smoothie. Jag bor nära ICA Nära Stuvsta. Går även bra att ses vid pendeltågsstationen. Hämtas vardagar efter 16.",
      tags: ["frukt", "vegan"],
      days: 2,
      owner: lena,
    },
    {
      title: "Köttbullar och potatissallad, ca 4 portioner",
      description:
        "Efter min 50-årsfest blev det mat över. Köttbullar och potatissallad, ungefär 4 portioner, kylförvarat. Ta med egna lådor! Jag bor i Majorna, nära spårvagnen.",
      tags: ["fest", "färdigmat"],
      days: 1,
      owner: maria,
    },
    {
      title: "Rökt lax, ca 600 g",
      description:
        "Efter min 50-årsfest blev det rökt lax över, ca 600 g, kylförvarat. Perfekt till en middag! Jag bor i Majorna, nära spårvagnen. Skriv så hittar vi en tid.",
      tags: ["fest", "fisk"],
      days: 1,
      owner: maria,
    },
    {
      title: "Prinsesstårta, 6 bitar",
      description:
        "Sex fina bitar prinsesstårta från min 50-årsfest, kylförvarade i en låda. Kom förbi i Majorna! Ta med något att bära i.",
      tags: ["fest", "bakverk"],
      days: 1,
      owner: maria,
    },
    {
      title: "Hembakat surdegsbröd, 3 limpor",
      description:
        "3 limpor surdeg, bakade i går. Kungsholmen. Skriv när du kan komma.",
      tags: ["bröd", "vegan"],
      days: 3,
      owner: erik,
    },
    {
      title: "Kanelbullar, ungefär 20 st",
      description:
        "Ca 20 kanelbullar, frysta, i en påse. Möllevången. Hämtas i veckan.",
      tags: ["bröd", "vegetariskt"],
      days: 2,
      owner: johan,
    },
    {
      title: "Zucchini, ca 3 kg",
      description:
        "Min odlingslott har gett fler zucchini än jag orkar äta. En kasse om ca 3 kg, både stora och små. Jag bor på Luthagen och är oftast hemma på kvällarna, skriv bara så fixar vi det!",
      tags: ["grönsaker", "vegan"],
      days: 6,
      owner: karin,
    },
    {
      title: "Krossade tomater, 8 burkar",
      description:
        "8 burkar krossade tomater, bäst före långt fram. Stuvsta. Jag kan möta upp om du kommer med pendeltåget. Annars finns parkering vid huset.",
      tags: ["konserv", "vegan"],
      days: 90,
      owner: lena,
    },
    {
      title: "Blandade skafferivaror inför flytt",
      description:
        "Nu flyttar vi på fredag och skafferiet måste tömmas! En flyttkartong med pasta, ris, mjöl och några kryddburkar som inte får plats. Vi bor på Södermalm, helst före helgen. Hör av dig så hittar vi en tid!",
      tags: ["skafferi", "vegan"],
      days: 6,
      owner: anna,
    },
    {
      title: "Havredryck, 12 förpackningar",
      description: "12 havredryck, ett helt flak. Möllevången. Du hämtar.",
      tags: ["vegan", "dryck"],
      days: 14,
      owner: johan,
    },

    // 17-21 must NOT be in the public list. Only date or status hides them.
    {
      title: "Naturell yoghurt, 3 liter",
      description:
        "Tre oöppnade förpackningar naturell yoghurt. Jag bor på Limhamn och kan lämna dem i porten om du skriver en tid, annars går det bra att ses vid bussen.",
      tags: ["mejeri", "vegetariskt"],
      days: -3,
      owner: sara,
    },
    {
      title: "Lasagne, stor form",
      description:
        "Hemlagad lasagne med köttfärs, räcker till ungefär fyra portioner. Jag bor i Mölndal.",
      tags: ["färdigmat"],
      days: 4,
      owner: omar,
      status: "reserved",
    },
    {
      title: "Müsli, 3 paket",
      description:
        "3 paket nötmüsli, oöppnade. Möllevången. Hämtas efter kl 18.",
      tags: ["skafferi", "vegetariskt"],
      days: 5,
      owner: johan,
      status: "collected",
    },
    {
      title: "Plommon, ca 3 kg",
      description:
        "Plommonträdet har gett mer än jag hinner äta. En hink med ca 3 kg mogna plommon, redan plockade. Jag bor på Luthagen.",
      tags: ["frukt", "vegan"],
      days: 8,
      owner: karin,
      status: "removed",
    },
    {
      title: "Pasta och ris, flyttkartong",
      description: "Pasta och ris från ett skafferi. Möllevången.",
      tags: ["skafferi", "vegan"],
      days: -2,
      owner: johan,
      status: "not_collected",
    },
  ];

  const created: Listing[] = [];
  for (const l of listings) {
    created.push(
      await Listing.create({
        title: l.title,
        description: l.description,
        city: l.owner.city,
        tags: l.tags,
        expiryDate: daysFromNow(l.days),
        userId: l.owner.user.id,
        ...(l.status ? { status: l.status } : {}),
      }),
    );
  }

  // The reserved listing has a reservation (made by Maria)
  const reserved = created.find((l) => l.status === "reserved");
  if (!reserved) {
    throw new Error("Seed data has no reserved listing");
  }
  await Reservation.create({ listingId: reserved.id, userId: maria.user.id });

  // The collected listing was reserved by Erik
  const collected = created.find((l) => l.status === "collected");
  if (!collected) {
    throw new Error("Seed data has no collected listing");
  }
  await Reservation.create({ listingId: collected.id, userId: erik.user.id });

  // The not_collected listing was reserved by Anna, so Anna is blocked for 7 days after its expiry
  const missed = created.find((l) => l.status === "not_collected");
  if (!missed) {
    throw new Error("Seed data has no not_collected listing");
  }
  await Reservation.create({ listingId: missed.id, userId: anna.user.id });
}
