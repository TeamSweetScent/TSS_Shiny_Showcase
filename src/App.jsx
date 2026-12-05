import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  CircleHelp,
  Download,
  Heart,
  LockKeyhole,
  LogOut,
  Menu,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Swords,
  Trash2,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import { supabase } from "./lib/supabase.js";

const DEX_SIZE = 649;
const SHINY_BACKUP_FORMAT = "team-sweetscent-shiny-backup";
const SHINY_BACKUP_VERSION = 1;
const REGIONS = [
  { name: "Kanto", start: 1, end: 151 },
  { name: "Johto", start: 152, end: 251 },
  { name: "Hoenn", start: 252, end: 386 },
  { name: "Sinnoh", start: 387, end: 493 },
  { name: "Unova", start: 494, end: 649 },
];
const METHODS = ["5× horde", "3× horde", "Fishing", "Single encounter", "Swarm", "Fossil", "Egg", "Other"];
const RARITY_ORDER = ["Egg", "Fossil", "Swarm", "Single encounter", "Fishing", "3× horde", "5× horde", "Other"];
function compareShinies(a, b, sortOrder) {
  const dateOrder = (a.date ?? "").localeCompare(b.date ?? "");
  const newestFirst = -dateOrder || a.pokemon.localeCompare(b.pokemon);
  if (sortOrder === "date-asc") return dateOrder || a.pokemon.localeCompare(b.pokemon);
  if (sortOrder === "rarity") {
    const aOrder = RARITY_ORDER.indexOf(a.method);
    const bOrder = RARITY_ORDER.indexOf(b.method);
    return (aOrder < 0 ? RARITY_ORDER.length : aOrder)
      - (bOrder < 0 ? RARITY_ORDER.length : bOrder) || newestFirst;
  }
  if (sortOrder === "encounters-desc" || sortOrder === "encounters-asc") {
    const aCount = Number(a.encounters);
    const bCount = Number(b.encounters);
    const hasACount = a.encounters !== null && a.encounters !== undefined && Number.isFinite(aCount);
    const hasBCount = b.encounters !== null && b.encounters !== undefined && Number.isFinite(bCount);
    if (hasACount !== hasBCount) return hasACount ? -1 : 1;
    if (hasACount && aCount !== bCount) {
      return sortOrder === "encounters-desc" ? bCount - aCount : aCount - bCount;
    }
    return newestFirst;
  }
  if (sortOrder === "pokemon-asc") return a.pokemon.localeCompare(b.pokemon) || newestFirst;
  if (sortOrder === "pokemon-id-asc") return a.pokemonId - b.pokemonId || newestFirst;
  if (sortOrder === "location-asc") return a.location.localeCompare(b.location) || newestFirst;
  if (sortOrder === "trainer-asc") return a.trainer.localeCompare(b.trainer) || newestFirst;
  return newestFirst;
}
const NATURES = [
  "Adamant", "Bashful", "Bold", "Brave", "Calm", "Careful", "Docile", "Gentle", "Hardy",
  "Hasty", "Impish", "Jolly", "Lax", "Lonely", "Mild", "Modest", "Naive", "Naughty",
  "Quiet", "Quirky", "Rash", "Relaxed", "Sassy", "Serious", "Timid",
];
const IV_STATS = [
  { key: "hp", label: "HP", name: "HP" },
  { key: "attack", label: "Atk", name: "Attack" },
  { key: "defense", label: "Def", name: "Defense" },
  { key: "specialAttack", label: "SpA", name: "Special Attack" },
  { key: "specialDefense", label: "SpD", name: "Special Defense" },
  { key: "speed", label: "Spe", name: "Speed" },
];
const POKEMON_NAME_OVERRIDES = {
  farfetchd: "Farfetch'd",
  "mr-mime": "Mr. Mime",
  "mime-jr": "Mime Jr.",
  "nidoran-f": "Nidoran♀",
  "nidoran-m": "Nidoran♂",
  "ho-oh": "Ho-Oh",
  "porygon-z": "Porygon-Z",
  flabebe: "Flabébé",
};
const POKEMON_API_URL = `https://pokeapi.co/api/v2/pokemon-species?limit=${DEX_SIZE}`;
const VIEW_LABELS = {
  team: "Team collectie",
  trainers: "Teamleden",
  dex: "Shiny Pokédex",
  admin: "Beheer",
};
const EN_TRANSLATIONS = {
  "Team collectie": "Team Collection",
  "Teamleden": "Team Members",
  "Geen teamleden": "No team members",
  "Beheer": "Admin",
  "Beheersecties": "Admin sections",
  "Shinybeheer": "Shinies",
  "Teambeheer": "Team management",
  "Inzendingen": "Submissions",
  "Back-up": "Backup",
  "Team Sweetscent start": "Team Sweetscent home",
  "Ingelogd als": "Signed in as",
  "Menu": "Menu",
  "Hoofdnavigatie": "Main navigation",
  "Team statistieken": "Team statistics",
  "TEAM SHINIES": "TEAM SHINIES",
  "ENCOUNTERS TOTAAL": "TOTAL ENCOUNTERS",
  "POKÉDEX-REGISTRATIES": "POKÉDEX ENTRIES",
  "TEAMLEDEN": "TEAM MEMBERS",
  "Meest recente shiny": "Most recent shiny",
  "Gevangen door": "Caught by",
  "Pokémon sprites via": "Pokémon sprites via",
  "Created by": "Created by",
  "TSS Shiny Showcase": "TSS Shiny Showcase",
  "Goedgekeurde online inzendingen konden niet worden geladen: {error}": "Could not load approved entries: {error}",
  "Goedgekeurde inzendingen laden…": "Loading approved entries…",
  "Zoek Pokémon of locatie": "Search Pokémon or location",
  "Zoek Pokémon...": "Search Pokémon...",
  "Filter op encounter methode": "Filter by encounter method",
  "Sorteren op": "Sort by",
  "Nieuwste eerst": "Newest first",
  "Oudste eerst": "Oldest first",
  "Zeldzaamheid · zeldzaamst eerst": "Rarity · rarest first",
  "Meeste encounters": "Most encounters",
  "Minste encounters": "Fewest encounters",
  "Pokémon A-Z": "Pokémon A-Z",
  "Pokédexnummer oplopend": "Pokédex number (ascending)",
  "Locatie A-Z": "Location A-Z",
  "Hunter A-Z": "Hunter A-Z",
  "Alle methodes": "All methods",
  "Fishing": "Fishing",
  "Single encounter": "Single encounter",
  "Swarm": "Swarm",
  "Fossil": "Fossil",
  "Egg": "Egg",
  "Other": "Other",
  "Gevangen shinies": "Caught shinies",
  "Geen shinies gevonden": "No shinies found",
  "Pas je zoekterm of filters aan.": "Adjust your search or filters.",
  "shiny": "shiny",
  "shinies": "shinies",
  "Terug naar leden": "Back to members",
  "Terug naar teamcollectie": "Back to Team Collection",
  "van": "of",
  "SHINIES": "SHINIES",
  "ENCOUNTERS": "ENCOUNTERS",
  "SOORTEN": "SPECIES",
  "Bekijk de shinies van {trainer}; shiny {pokemon}": "View {trainer}'s shinies; Shiny {pokemon}",
  "METHODE": "METHOD",
  "LOCATIE": "LOCATION",
  "DATUM": "DATE",
  "NATURE": "NATURE",
  "TSS POKÉDEX": "TSS POKÉDEX",
  "Pokédex status": "Pokédex status",
  "Shiny Pokédex": "Shiny Pokédex",
  "Gevangen": "Caught",
  "Gefaalde shiny": "Failed shiny",
  "Gefaalde shiny-ontmoetingen konden niet worden geladen: {error}": "Could not load failed shiny encounters: {error}",
  "Gefaalde ontmoetingen laden…": "Loading failed encounters…",
  "Zoek in shiny Pokédex": "Search the Shiny Pokédex",
  "Zoek Pokédexnummer of naam...": "Search Pokédex number or name...",
  "Filter Pokédex": "Filter Pokédex",
  "Alle Pokémon": "All Pokémon",
  "Mislukt": "Failed",
  "Nog te vinden": "Not found yet",
  "Niets gevonden": "Nothing found",
  "Probeer een ander nummer of een andere naam.": "Try another number or name.",
  "Gefaald door": "Failed for",
  "op": "on",
  "nog niet gevonden": "not found yet",
  "gefaald": "failed",
  "gevangen": "caught",
  "Gefaalde ontmoetingen": "Failed encounters",
  "Gefaalde ontmoetingen verschijnen rood in de Pokédex en tellen niet mee als gevangen.": "Failed encounters appear in red in the Pokédex and do not count as caught.",
  "Ontmoetingen laden of verwijderen mislukt: {error}": "Could not load or delete encounters: {error}",
  "Geen gefaalde ontmoetingen": "No failed encounters",
  "Kies hierboven \"Gefaald\" in het invoerformulier.": "Choose \"Failed\" in the form above.",
  "Pokémon uit PokéAPI (Gen I–V)": "Pokémon from PokéAPI (Gen I–V)",
  "Pokémonlijst laden uit PokéAPI…": "Loading Pokémon list from PokéAPI…",
  "Pokémonlijst laden mislukt: {error}": "Could not load Pokémon list: {error}",
  "Opnieuw proberen": "Try again",
  "Lid met account": "Team member account",
  "Selecteer een teamlid": "Select a team member",
  "Teamleden met een account laden…": "Loading team accounts…",
  "Teamleden laden mislukt: {error}": "Could not load team accounts: {error}",
  "Toegang is goedgekeurd, maar de teamledenlijst kon niet worden vernieuwd: {error}": "Access was approved, but the team member list could not be refreshed: {error}",
  "Er zijn nog geen goedgekeurde teamaccounts met een in-game naam.": "There are no approved team accounts with an in-game name yet.",
  "Resultaat": "Result",
  "Gefaald": "Failed",
  "Aantal encounters": "Encounter count",
  "Unknown (optioneel)": "Unknown (optional)",
  "Unknown": "Unknown",
  "Catch location": "Catch location",
  "Encounter soort": "Encounter type",
  "Catchdatum": "Catch date",
  "Datum (optioneel)": "Date (optional)",
  "Selecteer nature": "Select nature",
  "Opslaan mislukt: {error}": "Could not save: {error}",
  "De ontmoeting is opgeslagen, maar de Pokédex kon niet worden vernieuwd: {error}": "The encounter was saved, but the Pokédex could not be refreshed: {error}",
  "Gefaald opgeslagen in de Shiny Pokédex.": "Failed encounter added to the Shiny Pokédex.",
  "Wijzigingen opgeslagen.": "Changes saved.",
  "Shiny toegevoegd aan de collectie.": "Shiny added to the collection.",
  "Shiny wijzigen": "Edit shiny",
  "Shiny toevoegen": "Add shiny",
  "Wijzigingen opslaan": "Save changes",
  "Mislukte ontmoeting toevoegen": "Add failed encounter",
  "Annuleren": "Cancel",
  "Weet je zeker dat je de mislukte ontmoeting met {pokemon} wilt verwijderen?": "Are you sure you want to delete the failed encounter with {pokemon}?",
  "Verwijderen…": "Deleting…",
  "Verwijderen": "Delete",
  "datum onbekend": "date unknown",
  "Favoriete shiny": "Favorite shiny",
  "Favoriete shiny kiezen": "Choose favorite shiny",
  "Kies een gevangen shiny": "Choose a caught shiny",
  "Favoriet maken": "Make favorite",
  "Als favoriet instellen": "Set as favorite",
  "Favoriet verwijderen": "Remove favorite",
  "Favoriet": "Favorite",
  "Mijn dream shiny": "My dream shiny",
  "Je kunt één Dream shiny instellen; een nieuwe keuze vervangt de vorige.": "You can set one Dream shiny; a new choice replaces the previous one.",
  "Voorkeur opgeslagen, maar vernieuwen mislukt: {error}": "Preference saved, but refresh failed: {error}",
  "Dream shiny": "Dream shiny",
  "Dream shiny kiezen": "Choose dream shiny",
  "Kies een Pokémon": "Choose a Pokémon",
  "Geen favoriete shiny gekozen.": "No favorite shiny selected.",
  "Nog geen dream shiny gekozen.": "No dream shiny selected yet.",
  "Voorkeuren opslaan": "Save preferences",
  "Voorkeuren opgeslagen.": "Preferences saved.",
  "Voorkeuren opslaan mislukt: {error}": "Could not save preferences: {error}",
  "Voorkeuren laden mislukt: {error}": "Could not load preferences: {error}",
  "Log in via Beheer om je profielvoorkeuren aan te passen.": "Log in via Admin to edit your profile preferences.",
  "Je kunt alleen shinies kiezen die bij dit lid horen.": "You can only choose shinies belonging to this member.",
  "Profielvoorkeuren laden…": "Loading profile preferences…",
  "Geen Pokémon beschikbaar.": "No Pokémon available.",
  "BEHEER": "ADMIN",
  "Shiny beheer": "Shiny management",
  "Beheer shinies, teamleden en back-ups.": "Manage shinies, team members, and backups.",
  "Beheer je eigen shinies.": "Manage your own shinies.",
  "Beheer is nog niet ingesteld. Configureer eerst de Supabase-URL en anon key.": "Admin is not configured. Set up the Supabase URL and anon key first.",
  "Beheerderssessie laden…": "Loading admin session…",
  "Beheerlogin": "Admin login",
  "In-game username": "In-game username",
  "of bestaand admin-e-mailadres": "or existing admin email",
  "Wachtwoord": "Password",
  "Nog geen teamaccount?": "Need a team account?",
  "Account aanvragen": "Request an account",
  "Teamaccount aanvragen": "Request a team account",
  "Gebruik je in-game username. De superadmin keurt elke aanvraag handmatig goed.": "Use your in-game username. The superadmin reviews every request.",
  "Wachtwoord (minimaal 6 tekens)": "Password (at least 6 characters)",
  "Hoe kan ik je herkennen?": "How can I identify you?",
  "Al een account?": "Already have an account?",
  "Inloggen": "Log in",
  "Inloggen…": "Logging in…",
  "Aanvragen…": "Submitting…",
  "Opslaan…": "Saving…",
  " of bestaand admin-e-mailadres": " or existing admin email",
  "Typ om te zoeken...": "Type to search...",
  "Pokémonlijst laden…": "Loading Pokémon list…",
  "IVs (0–31)": "IVs (0–31)",
  "IVs · HP / Atk / Def / SpA / SpD / Spe": "IVs · HP / Atk / Def / SpA / SpD / Spe",
  "Onbekende fout.": "Unknown error.",
  "Kies een Pokémon uit de PokéAPI-suggesties.": "Choose a Pokémon from the PokéAPI suggestions.",
  "Weet je zeker dat je {pokemon} wilt verwijderen?": "Are you sure you want to delete {pokemon}?",
  "Dit account heeft geen beheerrechten.": "This account does not have admin permissions.",
  "Je teamaccount wacht nog op goedkeuring van de superadmin.": "Your team account is awaiting superadmin approval.",
  "Je teamaccount is niet goedgekeurd. Neem contact op met de superadmin.": "Your team account has not been approved. Contact the superadmin.",
  "Gebruik 2–32 tekens: letters, cijfers, punt, streepje of underscore.": "Use 2–32 characters: letters, numbers, period, hyphen, or underscore.",
  "Vul 5–500 tekens in zodat de superadmin je kan herkennen.": "Enter 5–500 characters so the superadmin can identify you.",
  "Account aangemaakt, maar er is geen sessie. Controleer of e-mailbevestiging uitstaat in Supabase Auth.": "Account created, but no session was created. Check that email confirmation is disabled in Supabase Auth.",
  "Account gemaakt, maar de aanvraag faalde ({requestError}) en uitloggen faalde ({signOutError}).": "Account created, but the request failed ({requestError}) and sign-out failed ({signOutError}).",
  "Account gemaakt, maar de toegangsaanvraag faalde: {error}. Neem contact op met de teambeheerder.": "Account created, but the access request failed: {error}. Contact the team admin.",
  "Je aanvraag is verstuurd, maar uitloggen is mislukt: {error}": "Your request was submitted, but sign-out failed: {error}",
  "Aanvraag verstuurd. Je kunt inloggen zodra de superadmin je account heeft goedgekeurd.": "Request submitted. You can log in once the superadmin approves your account.",
  "Wachtwoord vergeten? Neem contact op met de superadmin voor een reset.": "Forgot your password? Contact the superadmin to reset it.",
  "Uitloggen": "Log out",
  "Superadmin · volledig beheer": "Superadmin · full access",
  "Admin · beheer van eigen shinies": "Admin · manage own shinies",
  "{count} open aanvragen": "{count} open requests",
  "Aanvragen laden mislukt: {error}": "Could not load submissions: {error}",
  "Verwijderen mislukt: {error}": "Could not delete: {error}",
  "Teamaccount-aanvragen": "Team account requests",
  "Wachtwoord teamlid resetten": "Reset a team member's password",
  "Nieuw wachtwoord": "New password",
  "Bevestig nieuw wachtwoord": "Confirm new password",
  "Wachtwoord moet 6–128 tekens lang zijn.": "Password must be 6–128 characters long.",
  "De wachtwoorden komen niet overeen.": "The passwords do not match.",
  "Weet je zeker dat je het wachtwoord van {username} wilt resetten?": "Are you sure you want to reset {username}'s password?",
  "Wachtwoord voor {username} aangepast. Geef het nieuwe wachtwoord privé door.": "Password for {username} was updated. Share it privately.",
  "Wachtwoord resetten": "Reset password",
  "Wachtwoord wordt aangepast…": "Updating password…",
  "Wachtwoordreset mislukt: {error}": "Password reset failed: {error}",
  "Kies een teamlid en voer het nieuwe wachtwoord twee keer in.": "Select a team member and enter the new password twice.",
  "Teamleden verwijderen": "Remove team members",
  "Een teamaccount verwijderen wist het account en profielvoorkeuren definitief. Shinyregistraties blijven zichtbaar met de hunternaam.": "Deleting a team account permanently removes its account and profile preferences. Shiny entries remain visible with the hunter name.",
  "Typ {username} om het account definitief te verwijderen.": "Type {username} to permanently delete the account.",
  "Account verwijderen": "Delete account",
  "Account wordt verwijderd…": "Deleting account…",
  "Account van {username} definitief verwijderd. Shinyregistraties blijven behouden.": "The account for {username} was permanently deleted. Shiny entries were retained.",
  "Account verwijderen mislukt: {error}": "Could not delete the account: {error}",
  "Account verwijderd, maar vernieuwen is mislukt: {error}": "The account was deleted, but refreshing the site failed: {error}",
  "{count} wachten op jouw goedkeuring.": "{count} awaiting your approval.",
  "Aangevraagd {date}": "Requested {date}",
  "Herkenningsinfo:": "Identification info:",
  "Niet ingevuld bij deze oudere aanvraag.": "Not provided for this older request.",
  "Goedkeuren": "Approve",
  "Afwijzen": "Reject",
  "Geen teamaanvragen": "No team requests",
  "Nieuwe aanmeldingen verschijnen hier.": "New requests will appear here.",
  "Superadmin: je kunt alle shinies beheren.": "Superadmin: you can manage all shinies.",
  "Nieuwe shinies worden aan jouw account gekoppeld.": "New shinies are linked to your account.",
  "Alle shinies": "All shinies",
  "Mijn shinies": "My shinies",
  "{count} shiny beheerbaar": "{count} shiny managed",
  "{count} shinies beheerbaar": "{count} shinies managed",
  "Wijzigen": "Edit",
  "Nog geen shinies": "No shinies yet",
  "Voeg hierboven je eerste shiny toe.": "Add your first shiny above.",
  "Bestaande aanvragen": "Existing submissions",
  "Deze zijn ingestuurd voordat beheerlogin verplicht werd.": "These were submitted before admin login was required.",
  "Filter inzendingen": "Filter submissions",
  "In behandeling ({count})": "Pending ({count})",
  "Goedgekeurd": "Approved",
  "Afgewezen": "Rejected",
  "Alle inzendingen": "All submissions",
  "Vernieuwen": "Refresh",
  "Aanvragen laden…": "Loading submissions…",
  "ingediend {date}": "submitted {date}",
  "Geen inzendingen": "No submissions",
  "Er staan geen aanvragen in deze categorie.": "There are no submissions in this category.",
  "De shiny is goedgekeurd, maar de collectie kon niet worden ververst: {error}": "The shiny was approved, but the collection could not be refreshed: {error}",
  "{pokemon} is goedgekeurd.": "{pokemon} was approved.",
  "{pokemon} is afgewezen.": "{pokemon} was rejected.",
  "{username} heeft toegang gekregen.": "{username} now has access.",
  "De aanvraag van {username} is afgewezen.": "{username}'s request was rejected.",
  "Deze aanvraag is niet meer in behandeling. Ververs de lijst.": "This request is no longer pending. Refresh the list.",
  "Teamaccount-aanvragen laden mislukt: {error}": "Could not load team account requests: {error}",
  "Pokédex Entries": "Pokédex Entries",
  "Shiny-back-up": "Shiny backup",
  "Back-up van shinies, mislukte ontmoetingen en profielvoorkeuren. Wachtwoorden en accountgegevens zitten niet in het bestand.": "Backup of shinies, failed encounters, and profile preferences. Passwords and account credentials are not included.",
  "Back-up downloaden": "Download backup",
  "Back-upbestand laden (.json)": "Load backup file (.json)",
  "Selecteer een JSON-back-up": "Select a JSON backup",
  "Terugzetten vervangt de huidige shiny-inzendingen, mislukte ontmoetingen en profielvoorkeuren door de gegevens uit het bestand.": "Restoring replaces current shiny submissions, failed encounters, and profile preferences with the contents of the file.",
  "Bestand geladen: {shinies} shiny-inzendingen, {failures} mislukte ontmoetingen en {preferences} profielvoorkeuren.": "File loaded: {shinies} shiny submissions, {failures} failed encounters, and {preferences} profile preferences.",
  "Back-up terugzetten en huidige gegevens vervangen": "Restore backup and replace current data",
  "Typ {word} om de huidige shinygegevens te vervangen door deze back-up.": "Type {word} to replace the current shiny data with this backup.",
  "HERSTEL": "RESTORE",
  "Back-up maken…": "Creating backup…",
  "Back-up terugzetten…": "Restoring backup…",
  "Back-up gedownload.": "Backup downloaded.",
  "Back-up teruggezet.": "Backup restored.",
  "Back-up teruggezet, maar de gegevens op de site konden niet worden vernieuwd: {error}": "Backup restored, but the page could not refresh its data: {error}",
  "Back-up maken mislukt: {error}": "Could not create backup: {error}",
  "Back-upbestand laden mislukt: {error}": "Could not load backup file: {error}",
  "Back-up terugzetten mislukt: {error}": "Could not restore backup: {error}",
  "Dit bestand is geen geldige Team Sweetscent-back-up.": "This file is not a valid Team Sweetscent backup.",
  "De back-up is ongeldig of onvolledig.": "The backup is invalid or incomplete.",
  "Dit account mag geen shinyback-up maken.": "This account cannot create a shiny backup.",
};
const LanguageContext = createContext(null);

function createTranslator(language) {
  const translate = (text, values = {}) => {
    const translated = language === "en" ? EN_TRANSLATIONS[text] ?? text : text;
    return translated.replace(/\{(\w+)\}/g, (placeholder, key) => values[key] ?? placeholder);
  };
  translate.locale = language === "en" ? "en-US" : "nl-NL";
  return translate;
}

function useT() {
  return useContext(LanguageContext);
}

function spriteUrl(id) {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/shiny/${id}.png`;
}

function animatedSpriteUrl(id) {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/shiny/${id}.gif`;
}

function formatPokemonName(name) {
  if (POKEMON_NAME_OVERRIDES[name]) return POKEMON_NAME_OVERRIDES[name];
  return name.split("-").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

function PokemonSprite({ id, name, className, loading }) {
  const [animated, setAnimated] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  return (
    <img
      className={className}
      src={animated ? animatedSpriteUrl(id) : spriteUrl(id)}
      alt={name}
      loading={loading}
      onError={() => {
        if (animated) setAnimated(false);
      }}
    />
  );
}

function DexSilhouette({ id }) {
  const [unavailable, setUnavailable] = useState(false);

  if (unavailable) return <span className="dex-placeholder"><Sparkles size={17} /></span>;

  return (
    <img
      className="dex-silhouette"
      src={spriteUrl(id)}
      alt=""
      loading="lazy"
      onError={() => {
        console.warn(`Pokédex-sprite #${id} kon niet worden geladen.`);
        setUnavailable(true);
      }}
    />
  );
}

function shuffleItems(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
  }
  return shuffled;
}

function BackgroundPokemon({ shinies, shellRef }) {
  const [pageSize, setPageSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return undefined;

    const updateSize = () => {
      const width = shell.clientWidth;
      const height = shell.scrollHeight;
      setPageSize((current) => (
        current.width === width && current.height === height ? current : { width, height }
      ));
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(shell);
    return () => observer.disconnect();
  }, [shellRef]);

  const spriteCount = Math.min(64, Math.max(16, Math.ceil(pageSize.height / 120)));
  const pokemon = useMemo(() => {
    const unique = [...new Map(
      shinies
        .filter((entry) => Number.isInteger(entry.pokemonId))
        .map((entry) => [entry.pokemonId, entry]),
    ).values()];

    const selected = [];
    while (unique.length && selected.length < spriteCount) {
      const batch = shuffleItems(unique);
      selected.push(...batch.slice(0, spriteCount - selected.length));
    }
    return selected;
  }, [shinies, spriteCount]);
  const positionedPokemon = useMemo(() => {
    if (!pageSize.width || !pageSize.height || !pokemon.length) return [];

    const columns = Math.max(1, Math.ceil(Math.sqrt((pokemon.length * pageSize.width) / pageSize.height)));
    const rows = Math.ceil(pokemon.length / columns);
    const cells = shuffleItems(
      Array.from({ length: rows * columns }, (_, index) => ({
        row: Math.floor(index / columns),
        column: index % columns,
      })),
    ).slice(0, pokemon.length);

    return cells.map(({ row, column }, index) => ({
      entry: pokemon[index],
      top: `${((row + .35 + Math.random() * .3) / rows) * 100}%`,
      left: `${((column + .35 + Math.random() * .3) / columns) * 100}%`,
    }));
  }, [pageSize, pokemon]);

  if (!positionedPokemon.length) return null;

  return (
    <div className="background-sprites" aria-hidden="true">
      {positionedPokemon.map(({ entry, top, left }, index) => (
        <img
          key={`${entry.pokemonId}-${index}`}
          className="background-sprite"
          src={spriteUrl(entry.pokemonId)}
          alt=""
          loading="lazy"
          style={{ top, left }}
        />
      ))}
    </div>
  );
}

function formatNumber(number, locale = "nl-NL") {
  return new Intl.NumberFormat(locale).format(number);
}

function formatEncounterTotal(entries, locale = "nl-NL") {
  const total = entries.reduce((sum, entry) => {
    const encounters = Number(entry.encounters);
    return entry.encounters !== null
      && entry.encounters !== undefined
      && Number.isFinite(encounters)
      && encounters > 0
      ? sum + encounters
      : sum;
  }, 0);
  return formatNumber(total, locale);
}

function formatEncounterCount(encounters, locale = "nl-NL") {
  return Number.isFinite(encounters) ? formatNumber(encounters, locale) : "Unknown";
}

function formatDate(date, locale = "nl-NL") {
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(
    new Date(`${date}T12:00:00`),
  );
}

function createEmptySubmission() {
  return {
    pokemon: "",
    pokemonId: "",
    trainer: "",
    result: "caught",
    encounters: "",
    location: "",
    method: METHODS[0],
    date: "",
    nature: "",
    ivs: Object.fromEntries(IV_STATS.map(({ key }) => [key, ""])),
  };
}

function authEmailForUsername(username) {
  if (username.includes("@")) return username.trim();
  return `${username.trim().toLowerCase()}@members.team-sweetscent.invalid`;
}

function formatSupabaseShiny(row) {
  return {
    id: `supabase-${row.id}`,
    databaseId: row.id,
    ownerId: row.owner_id,
    pokemonId: row.pokemon_id,
    pokemon: row.pokemon,
    trainer: row.trainer,
    encounters: row.encounters,
    location: row.location,
    method: row.method,
    date: row.date,
    nature: row.nature,
    ivs: row.ivs,
    note: "",
  };
}

async function fetchApprovedShinies() {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("shiny_submissions")
    .select("id,pokemon_id,pokemon,trainer,encounters,location,method,date,nature,ivs")
    .eq("status", "approved")
    .order("date", { ascending: false });
  if (error) throw error;
  return data.map(formatSupabaseShiny);
}

async function fetchMemberShinyPreferences() {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc("get_member_shiny_preferences");
  if (error) throw error;
  return data ?? [];
}

async function fetchTeamMemberUsernames() {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc("get_public_team_member_usernames");
  if (error) throw error;
  return (data ?? [])
    .map((member) => typeof member.game_username === "string" ? member.game_username.trim() : "")
    .filter(Boolean);
}

async function fetchFailedEncounters() {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("failed_shiny_encounters")
    .select("id,pokemon_id,pokemon,trainer,date,created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id,
    pokemonId: row.pokemon_id,
    pokemon: row.pokemon,
    trainer: row.trainer,
    date: row.date,
    createdAt: row.created_at,
  }));
}

async function fetchPokemonOptions(signal) {
  const response = await fetch(POKEMON_API_URL, { signal });
  if (!response.ok) throw new Error(`PokéAPI antwoordde met status ${response.status}.`);
  const result = await response.json();
  if (!Array.isArray(result.results)) throw new Error("De Pokémonlijst van PokéAPI heeft een onverwacht formaat.");

  const options = result.results.map(({ name, url }) => {
    const pokemonId = Number(url.split("/").filter(Boolean).pop());
    if (!name || !Number.isInteger(pokemonId) || pokemonId < 1 || pokemonId > DEX_SIZE) return null;
    return { pokemonId, name: formatPokemonName(name) };
  }).filter(Boolean);

  if (options.length !== DEX_SIZE) {
    throw new Error(`PokéAPI gaf ${options.length} Pokémon terug; er werden er ${DEX_SIZE} verwacht.`);
  }
  return options;
}

function App() {
  const [language, setLanguage] = useState(() => localStorage.getItem("tss-language") === "en" ? "en" : "nl");
  const t = useMemo(() => createTranslator(language), [language]);
  const [view, setView] = useState("team");
  const appShellRef = useRef(null);
  const [selectedHunter, setSelectedHunter] = useState("");
  const [hunterReturnView, setHunterReturnView] = useState("team");
  const [search, setSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState("Alle methodes");
  const [menuOpen, setMenuOpen] = useState(false);
  const [approvedShinies, setApprovedShinies] = useState([]);
  const [approvedLoadError, setApprovedLoadError] = useState("");
  const [approvedLoading, setApprovedLoading] = useState(Boolean(supabase));
  const [failedEncounters, setFailedEncounters] = useState([]);
  const [failedLoadError, setFailedLoadError] = useState("");
  const [failedLoading, setFailedLoading] = useState(Boolean(supabase));
  const [memberPreferences, setMemberPreferences] = useState([]);
  const [memberPreferencesError, setMemberPreferencesError] = useState("");
  const [teamMemberUsernames, setTeamMemberUsernames] = useState([]);
  const [teamMembersLoading, setTeamMembersLoading] = useState(Boolean(supabase));
  const [teamMembersError, setTeamMembersError] = useState("");

  useEffect(() => {
    localStorage.setItem("tss-language", language);
    document.documentElement.lang = language;
  }, [language]);

  const allShinies = approvedShinies;
  const members = useMemo(
    () => [...new Set(teamMemberUsernames)].sort((a, b) => a.localeCompare(b)),
    [teamMemberUsernames],
  );
  const locations = useMemo(() => [...new Set(allShinies.map((entry) => entry.location))].sort(), [allShinies]);
  const allFiltered = useMemo(
    () =>
      allShinies
        .filter((entry) => methodFilter === "Alle methodes" || entry.method === methodFilter)
        .filter((entry) => `${entry.pokemon} ${entry.location}`.toLowerCase().includes(search.toLowerCase())),
    [allShinies, methodFilter, search],
  );
  const totalEncounters = formatEncounterTotal(allShinies, t.locale);
  const dexSpecies = useMemo(() => new Map(allShinies.map((entry) => [entry.pokemonId, entry])), [allShinies]);
  const hunterShinies = useMemo(
    () => allShinies
      .filter((entry) => entry.trainer === selectedHunter)
      .sort((a, b) => b.date.localeCompare(a.date)),
    [allShinies, selectedHunter],
  );

  useEffect(() => {
    let active = true;

    async function loadCollections() {
      const [shiniesResult, failuresResult, preferencesResult, teamMembersResult] = await Promise.allSettled([
        fetchApprovedShinies(),
        fetchFailedEncounters(),
        fetchMemberShinyPreferences(),
        fetchTeamMemberUsernames(),
      ]);
      if (!active) return;
      if (shiniesResult.status === "fulfilled") {
        setApprovedShinies(shiniesResult.value);
        setApprovedLoadError("");
      } else {
        setApprovedLoadError(shiniesResult.reason instanceof Error ? shiniesResult.reason.message : "Onbekende fout.");
      }
      if (failuresResult.status === "fulfilled") {
        setFailedEncounters(failuresResult.value);
        setFailedLoadError("");
      } else {
        setFailedLoadError(failuresResult.reason instanceof Error ? failuresResult.reason.message : "Onbekende fout.");
      }
      if (preferencesResult.status === "fulfilled") {
        setMemberPreferences(preferencesResult.value);
        setMemberPreferencesError("");
      } else {
        setMemberPreferencesError(preferencesResult.reason instanceof Error ? preferencesResult.reason.message : "Onbekende fout.");
      }
      if (teamMembersResult.status === "fulfilled") {
        setTeamMemberUsernames(teamMembersResult.value);
        setTeamMembersError("");
      } else {
        setTeamMemberUsernames([]);
        setTeamMembersError(teamMembersResult.reason instanceof Error ? teamMembersResult.reason.message : "Onbekende fout.");
      }
      setApprovedLoading(false);
      setFailedLoading(false);
      setTeamMembersLoading(false);
    }

    loadCollections();
    return () => {
      active = false;
    };
  }, []);

  function navigate(nextView) {
    setView(nextView);
    setSelectedHunter("");
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openHunter(hunter) {
    if (view !== "hunter") {
      setHunterReturnView(view === "trainers" ? "trainers" : "team");
    }
    setSelectedHunter(hunter);
    setView("hunter");
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function reloadMemberPreferences() {
    try {
      const rows = await fetchMemberShinyPreferences();
      setMemberPreferences(rows);
      setMemberPreferencesError("");
    } catch (error) {
      setMemberPreferencesError(error instanceof Error ? error.message : "Onbekende fout.");
      throw error;
    }
  }

  async function reloadTeamMemberUsernames() {
    setTeamMembersLoading(true);
    setTeamMembersError("");
    try {
      setTeamMemberUsernames(await fetchTeamMemberUsernames());
    } catch (error) {
      setTeamMembersError(error instanceof Error ? error.message : "Onbekende fout.");
      throw error;
    } finally {
      setTeamMembersLoading(false);
    }
  }

  async function reloadApprovedShinies() {
    setApprovedLoading(true);
    try {
      const rows = await fetchApprovedShinies();
      setApprovedShinies(rows);
      setApprovedLoadError("");
    } catch (error) {
      setApprovedLoadError(error instanceof Error ? error.message : "Onbekende fout.");
      throw error;
    } finally {
      setApprovedLoading(false);
    }
  }

  async function reloadFailedEncounters() {
    setFailedLoading(true);
    try {
      const rows = await fetchFailedEncounters();
      setFailedEncounters(rows);
      setFailedLoadError("");
    } catch (error) {
      setFailedLoadError(error instanceof Error ? error.message : "Onbekende fout.");
      throw error;
    } finally {
      setFailedLoading(false);
    }
  }

  return (
    <LanguageContext.Provider value={t}>
      <div className="app-shell" ref={appShellRef}>
        <BackgroundPokemon shinies={allShinies} shellRef={appShellRef} />
        <header className="topbar">
          <button className="brand" type="button" onClick={() => navigate("team")} aria-label={t("Team Sweetscent start")}>
            <span className="brand-copy"><strong>TEAM SWEETSCENT</strong></span>
          </button>
          <button className="mobile-menu" type="button" aria-label={t("Menu")} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <nav className={menuOpen ? "main-nav is-open" : "main-nav"} aria-label={t("Hoofdnavigatie")}>
            {Object.entries(VIEW_LABELS).map(([key, label]) => (
              <button key={key} type="button" className={view === key || (view === "hunter" && key === "trainers") ? "nav-link active" : "nav-link"} onClick={() => navigate(key)}>
                {t(label)}
              </button>
            ))}
          </nav>
          <div className="header-actions">
            <button
              className="language-switch"
              type="button"
              aria-label={language === "nl" ? "Switch to English" : "Schakel over naar Nederlands"}
              title={language === "nl" ? "Switch to English" : "Schakel over naar Nederlands"}
              onClick={() => setLanguage((current) => current === "nl" ? "en" : "nl")}
            >
              {language.toUpperCase()}
            </button>
          </div>
        </header>

        <main>
          {view === "admin" ? (
            <AdminView
              onApproved={reloadApprovedShinies}
              onFailedEncountersChanged={reloadFailedEncounters}
              memberPreferences={memberPreferences}
              onPreferencesChanged={reloadMemberPreferences}
              onTeamMembersChanged={reloadTeamMemberUsernames}
            />
          ) : view === "dex" ? (
            <DexView
              dexSpecies={dexSpecies}
              shinies={allShinies}
              members={members}
              totalEncounters={totalEncounters}
              setView={navigate}
              failedEncounters={failedEncounters}
              failedLoading={failedLoading}
              failedLoadError={failedLoadError}
            />
          ) : view === "hunter" && selectedHunter ? (
            <HunterView
              hunter={selectedHunter}
              entries={hunterShinies}
              returnView={hunterReturnView}
              onBack={() => navigate(hunterReturnView)}
              onSelectHunter={openHunter}
              memberPreferences={memberPreferences}
              memberPreferencesError={memberPreferencesError}
              onPreferencesChanged={reloadMemberPreferences}
            />
          ) : (
            <CollectionView
              setView={navigate}
              mode={view === "trainers" ? "members" : "sprites"}
              onSelectHunter={openHunter}
              members={members}
              teamMembersLoading={teamMembersLoading}
              teamMembersError={teamMembersError}
              allFiltered={allFiltered}
              search={search}
              setSearch={setSearch}
              methodFilter={methodFilter}
              setMethodFilter={setMethodFilter}
              shinies={allShinies}
              totalEncounters={totalEncounters}
              approvedLoadError={approvedLoadError}
              approvedLoading={approvedLoading}
            />
          )}
        </main>
        <footer className="footer">
          <span className="footer-source">{t("Pokémon sprites via")} <a href="https://pokeapi.co/" target="_blank" rel="noreferrer">PokéAPI</a></span>
          <span className="footer-creator">
            {t("Created by")} <strong className="footer-creator-name">ChonkerInDonker</strong>
            <PokemonSprite id={472} name="Shiny Gliscor" className="footer-gliscor" loading="lazy" />
          </span>
          <span className="footer-copyright">
            © {new Date().getFullYear()} Team Sweetscent
          </span>
        </footer>
      </div>
    </LanguageContext.Provider>
  );
}

function CollectionView({
  setView,
  mode,
  onSelectHunter,
  members,
  teamMembersLoading,
  teamMembersError,
  allFiltered,
  search,
  setSearch,
  methodFilter,
  setMethodFilter,
  shinies,
  totalEncounters,
  approvedLoadError,
  approvedLoading,
}) {
  const t = useT();
  const [sortOrder, setSortOrder] = useState("rarity");
  const latestShiny = useMemo(
    () => shinies.reduce((latest, entry) => !latest || entry.date > latest.date ? entry : latest, null),
    [shinies],
  );
  const sortedShinies = useMemo(
    () => [...allFiltered].sort((a, b) => compareShinies(a, b, sortOrder)),
    [allFiltered, sortOrder],
  );
  const groupedShinies = useMemo(
    () =>
      members
        .map((trainer) => {
          const trainerKey = trainer.trim().toLowerCase();
          return {
            trainer,
            entries: sortedShinies.filter((entry) => entry.trainer.trim().toLowerCase() === trainerKey),
            hasShinies: shinies.some((entry) => entry.trainer.trim().toLowerCase() === trainerKey),
          };
        })
        .filter((group) => group.entries.length > 0 || !group.hasShinies)
        .sort((a, b) => (sortOrder === "trainer-asc" ? 0 : b.entries.length - a.entries.length)
          || a.trainer.localeCompare(b.trainer)),
    [members, sortedShinies, shinies, sortOrder],
  );
  function renderSpriteTile(entry, showTrainer = false) {
    return (
      <SpriteTile
        key={entry.id}
        entry={entry}
        onSelectHunter={() => onSelectHunter(entry.trainer)}
        showTrainer={showTrainer}
      />
    );
  }

  return (
    <>
      <TeamStats
        shinies={shinies}
        members={members}
        totalEncounters={totalEncounters}
        setView={setView}
      />

      {mode === "sprites" && latestShiny && (
        <section className="latest-shiny" aria-label={t("Meest recente shiny")}>
          <div className="latest-shiny-stage">
            <PokemonSprite
              id={latestShiny.pokemonId}
              name={`Shiny ${latestShiny.pokemon}`}
              className="latest-shiny-sprite"
            />
          </div>
          <div className="latest-shiny-content">
            <div className="eyebrow">{t("Meest recente shiny")}</div>
            <h2>{latestShiny.pokemon}</h2>
            <p className="latest-shiny-trainer">
              {t("Gevangen door")} <button type="button" className="hunter-name-button" onClick={() => onSelectHunter(latestShiny.trainer)}>{latestShiny.trainer}</button> · {formatDate(latestShiny.date, t.locale)}
            </p>
            <ShinyDetails entry={latestShiny} />
          </div>
        </section>
      )}

      <section className="collection-section" id="collection">
        <div className="section-heading">
          <div>
            <h2 className={mode === "sprites" ? "showcase-title" : undefined}>{mode === "members" ? t("Teamleden") : t("TSS Shiny Showcase")}</h2>
          </div>
        </div>

        {approvedLoadError && (
          <div className="form-message error-message" role="alert">
            {t("Goedgekeurde online inzendingen konden niet worden geladen: {error}", { error: approvedLoadError })}
          </div>
        )}
        {approvedLoading && <p className="pokemon-load-message" role="status">{t("Goedgekeurde inzendingen laden…")}</p>}
        {mode === "members" && teamMembersError && (
          <div className="form-message error-message" role="alert">
            {t("Teamleden laden mislukt: {error}", { error: teamMembersError })}
          </div>
        )}

        <div className="collection-controls">
          <div className="filters">
            <label className="search-field">
              <Search size={16} />
              <input aria-label={t("Zoek Pokémon of locatie")} placeholder={t("Zoek Pokémon...")} value={search} onChange={(event) => setSearch(event.target.value)} />
              <kbd>/</kbd>
            </label>
            <label className="select-field">
              <select aria-label={t("Filter op encounter methode")} value={methodFilter} onChange={(event) => setMethodFilter(event.target.value)}>
                <option value="Alle methodes">{t("Alle methodes")}</option>
                {METHODS.map((method) => <option key={method} value={method}>{t(method)}</option>)}
              </select>
              <ChevronDown size={15} />
            </label>
            <label className="select-field sort-field">
              <select aria-label={t("Sorteren op")} value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}>
                <option value="date-desc">{t("Nieuwste eerst")}</option>
                <option value="date-asc">{t("Oudste eerst")}</option>
                <option value="rarity">{t("Zeldzaamheid · zeldzaamst eerst")}</option>
                <option value="encounters-desc">{t("Meeste encounters")}</option>
                <option value="encounters-asc">{t("Minste encounters")}</option>
                <option value="pokemon-id-asc">{t("Pokédexnummer oplopend")}</option>
                <option value="pokemon-asc">{t("Pokémon A-Z")}</option>
                <option value="location-asc">{t("Locatie A-Z")}</option>
                <option value="trainer-asc">{t("Hunter A-Z")}</option>
              </select>
              <ChevronDown size={15} />
            </label>
          </div>
        </div>

        {mode === "members" && teamMembersLoading ? (
          <p className="pokemon-load-message" role="status">{t("Teamleden met een account laden…")}</p>
        ) : mode === "members" && teamMembersError ? null : mode === "members" ? (
          groupedShinies.length ? (
            <div className="member-groups">
              {groupedShinies.map(({ trainer, entries }) => (
                <section className="member-group" key={trainer}>
                  <div className="member-group-heading">
                    <h3>
                      <button type="button" className="hunter-name-button" onClick={() => onSelectHunter(trainer)}>
                        {trainer}
                      </button>
                      {" "}
                      <span className="heading-count">({entries.length})</span>
                    </h3>
                  </div>
                  {entries.length ? (
                    <div className="sprite-grid member-sprite-grid">
                      {entries.map((entry) => renderSpriteTile(entry))}
                    </div>
                  ) : (
                    <p className="member-group-empty">{t("Nog geen shinies")}</p>
                  )}
                </section>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <CircleHelp size={22} />
              <strong>{members.length ? t("Geen shinies gevonden") : t("Geen teamleden")}</strong>
              {members.length > 0 && <span>{t("Pas je zoekterm of filters aan.")}</span>}
            </div>
          )
        ) : allFiltered.length ? (
          <div className="sprite-grid">{sortedShinies.map((entry) => renderSpriteTile(entry, true))}</div>
        ) : (
          <div className="empty-state"><CircleHelp size={22} /><strong>{t("Geen shinies gevonden")}</strong><span>{t("Pas je zoekterm of filters aan.")}</span></div>
        )}
        <div className="collection-bottom">
          <span><strong>{String(allFiltered.length).padStart(2, "0")}</strong> {t("van")} {String(shinies.length).padStart(2, "0")} {t("TEAM SHINIES").toLowerCase()}</span>
        </div>
      </section>
    </>
  );
}

function HunterView({
  hunter,
  entries,
  returnView,
  onBack,
  onSelectHunter,
  memberPreferences,
  memberPreferencesError,
  onPreferencesChanged,
}) {
  const t = useT();
  const [authUserId, setAuthUserId] = useState(null);
  const [identityLoading, setIdentityLoading] = useState(Boolean(supabase));
  const [identityError, setIdentityError] = useState("");
  const [ownerUsername, setOwnerUsername] = useState("");
  const [favoriteSubmissionId, setFavoriteSubmissionId] = useState("");
  const [dreamPokemonId, setDreamPokemonId] = useState("");
  const [pokemonOptions, setPokemonOptions] = useState([]);
  const [pokemonOptionsLoading, setPokemonOptionsLoading] = useState(false);
  const [pokemonOptionsError, setPokemonOptionsError] = useState("");
  const [pokemonOptionsReloadKey, setPokemonOptionsReloadKey] = useState(0);
  const [preferencesSaving, setPreferencesSaving] = useState(false);
  const [preferencesSaveError, setPreferencesSaveError] = useState("");
  const [preferencesRefreshError, setPreferencesRefreshError] = useState("");
  const [preferencesSaveMessage, setPreferencesSaveMessage] = useState("");
  const memberPreference = memberPreferences.find(
    (preference) => preference.trainer?.trim().toLowerCase() === hunter.trim().toLowerCase(),
  );
  const isProfileOwner = Boolean(
    ownerUsername && ownerUsername.trim().toLowerCase() === hunter.trim().toLowerCase(),
  );
  const needsPokemonOptions = isProfileOwner || Boolean(memberPreference?.dream_pokemon_id);
  const favoriteEntry = entries.find((entry) => entry.databaseId === memberPreference?.favorite_shiny_id);
  const dreamPokemon = pokemonOptions.find(
    (pokemon) => pokemon.pokemonId === memberPreference?.dream_pokemon_id,
  );

  useEffect(() => {
    if (!supabase) {
      setIdentityLoading(false);
      return undefined;
    }

    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setAuthUserId(session?.user.id ?? null);
      setIdentityLoading(false);
      setIdentityError("");
    });

    async function readSession() {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (active) setAuthUserId(data.session?.user.id ?? null);
      } catch (error) {
        if (active) setIdentityError(error instanceof Error ? error.message : "Unknown error.");
      } finally {
        if (active) setIdentityLoading(false);
      }
    }

    readSession();
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !authUserId) {
      setOwnerUsername("");
      return undefined;
    }

    let active = true;
    setOwnerUsername("");
    setIdentityLoading(true);
    async function loadMemberIdentity() {
      try {
        const { data, error } = await supabase
          .from("admin_users")
          .select("game_username")
          .eq("user_id", authUserId)
          .maybeSingle();
        if (error) throw error;
        if (active) setOwnerUsername(data?.game_username ?? "");
      } catch (error) {
        if (active) setIdentityError(error instanceof Error ? error.message : "Unknown error.");
      } finally {
        if (active) setIdentityLoading(false);
      }
    }

    loadMemberIdentity();
    return () => {
      active = false;
    };
  }, [authUserId]);

  useEffect(() => {
    setFavoriteSubmissionId(memberPreference?.favorite_shiny_id ?? "");
    setDreamPokemonId(memberPreference?.dream_pokemon_id ? String(memberPreference.dream_pokemon_id) : "");
  }, [hunter, memberPreference?.favorite_shiny_id, memberPreference?.dream_pokemon_id]);

  useEffect(() => {
    setPreferencesSaveError("");
    setPreferencesRefreshError("");
    setPreferencesSaveMessage("");
  }, [hunter]);

  useEffect(() => {
    if (!needsPokemonOptions) return undefined;

    const controller = new AbortController();
    setPokemonOptionsLoading(true);
    setPokemonOptionsError("");
    async function loadPokemonOptions() {
      try {
        setPokemonOptions(await fetchPokemonOptions(controller.signal));
      } catch (error) {
        if (error.name !== "AbortError") {
          setPokemonOptionsError(error instanceof Error ? error.message : "Unknown error.");
        }
      } finally {
        if (!controller.signal.aborted) setPokemonOptionsLoading(false);
      }
    }

    loadPokemonOptions();
    return () => controller.abort();
  }, [needsPokemonOptions, pokemonOptionsReloadKey]);

  async function savePreferences(event) {
    event.preventDefault();
    setPreferencesSaveError("");
    setPreferencesRefreshError("");
    setPreferencesSaveMessage("");
    const selectedFavorite = entries.find((entry) => entry.databaseId === favoriteSubmissionId);
    if (favoriteSubmissionId && !selectedFavorite) {
      setPreferencesSaveError(t("Je kunt alleen shinies kiezen die bij dit lid horen."));
      return;
    }

    setPreferencesSaving(true);
    try {
      const { error } = await supabase.rpc("set_member_shiny_preferences", {
        p_favorite_shiny_id: favoriteSubmissionId || null,
        p_dream_pokemon_id: dreamPokemonId ? Number(dreamPokemonId) : null,
      });
      if (error) throw error;
      setPreferencesSaveMessage(t("Voorkeuren opgeslagen."));
      try {
        await onPreferencesChanged();
      } catch (error) {
        setPreferencesRefreshError(t("Voorkeuren laden mislukt: {error}", {
          error: error instanceof Error ? error.message : t("Onbekende fout."),
        }));
      }
    } catch (error) {
      setPreferencesSaveError(t("Voorkeuren opslaan mislukt: {error}", {
        error: error instanceof Error ? error.message : t("Onbekende fout."),
      }));
    } finally {
      setPreferencesSaving(false);
    }
  }

  const totalEncounters = formatEncounterTotal(entries, t.locale);
  const speciesCount = new Set(entries.map((entry) => entry.pokemonId)).size;
  const canEditPreferences = Boolean(supabase && authUserId && isProfileOwner);

  return (
    <section className="collection-section hunter-page">
      <button type="button" className="text-link hunter-back-link" onClick={onBack}>
        <ArrowLeft size={15} /> {t(returnView === "trainers" ? "Terug naar leden" : "Terug naar teamcollectie")}
      </button>
      <div className="section-heading hunter-page-heading">
        <div>
          <h2>{hunter}</h2>
        </div>
      </div>
      <div className="stats-row hunter-stats" aria-label={`${hunter} statistieken`}>
        <Stat icon={<Sparkles size={18} />} value={String(entries.length)} label={t("SHINIES")} />
        <Stat icon={<Swords size={18} />} value={totalEncounters} label={t("ENCOUNTERS")} />
        <Stat
          icon={<BookOpen size={18} />}
          value={`${String(speciesCount).padStart(2, "0")}/${DEX_SIZE}`}
          label={t("POKÉDEX-REGISTRATIES")}
        />
      </div>
      {memberPreferencesError && (
        <div className="form-message error-message" role="alert">
          {t("Voorkeuren laden mislukt: {error}", { error: memberPreferencesError })}
        </div>
      )}
      {identityError && <div className="form-message error-message" role="alert">{identityError}</div>}
      {favoriteEntry ? (
        <section className="profile-highlight profile-favorite" aria-label={t("Favoriete shiny")}>
          <PokemonSprite
            id={favoriteEntry.pokemonId}
            name={`Shiny ${favoriteEntry.pokemon}`}
            className="profile-highlight-sprite"
          />
          <div className="profile-highlight-content">
            <div className="eyebrow">{t("Favoriete shiny")}</div>
            <h3>{favoriteEntry.pokemon}</h3>
            <ShinyDetails entry={favoriteEntry} />
          </div>
        </section>
      ) : (
        <div className="profile-no-favorite">{t("Geen favoriete shiny gekozen.")}</div>
      )}
      {memberPreference?.dream_pokemon_id && (
        <section className="profile-highlight profile-dream-shiny" aria-label={t("Dream shiny")}>
          <PokemonSprite
            id={memberPreference.dream_pokemon_id}
            name={`Shiny ${dreamPokemon?.name ?? `#${memberPreference.dream_pokemon_id}`}`}
            className="profile-highlight-sprite"
          />
          <div className="profile-highlight-content">
            <div className="eyebrow">{t("Dream shiny")}</div>
            <h3>{dreamPokemon?.name ?? `#${String(memberPreference.dream_pokemon_id).padStart(3, "0")}`}</h3>
          </div>
        </section>
      )}
      {canEditPreferences ? (
        <form className="profile-preferences-form" onSubmit={savePreferences}>
          <h3>{t("Favoriete shiny kiezen")}</h3>
          <p>{t("Je kunt alleen shinies kiezen die bij dit lid horen.")}</p>
          <div className="profile-preferences-fields">
            <label className="form-field">
              <span>{t("Favoriete shiny")}</span>
              <select
                value={favoriteSubmissionId}
                onChange={(event) => setFavoriteSubmissionId(event.target.value)}
              >
                <option value="">{t("Kies een gevangen shiny")}</option>
                {entries.map((entry) => (
                  <option key={entry.databaseId} value={entry.databaseId}>
                    {entry.pokemon} (#{String(entry.pokemonId).padStart(3, "0")})
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span>{t("Dream shiny kiezen")}</span>
              <select
                value={dreamPokemonId}
                onChange={(event) => setDreamPokemonId(event.target.value)}
                disabled={pokemonOptionsLoading || Boolean(pokemonOptionsError)}
              >
                <option value="">{t("Kies een Pokémon")}</option>
                {pokemonOptions.map((pokemon) => (
                  <option key={pokemon.pokemonId} value={pokemon.pokemonId}>
                    {pokemon.name} (#{String(pokemon.pokemonId).padStart(3, "0")})
                  </option>
                ))}
              </select>
              {pokemonOptionsLoading && <small role="status">{t("Pokémonlijst laden…")}</small>}
              {pokemonOptionsError && (
                <span className="pokemon-load-error" role="alert">
                  {t("Pokémonlijst laden mislukt: {error}", { error: pokemonOptionsError })}
                  <button type="button" onClick={() => setPokemonOptionsReloadKey((key) => key + 1)}>
                    {t("Opnieuw proberen")}
                  </button>
                </span>
              )}
              {!pokemonOptionsLoading && !pokemonOptionsError && !pokemonOptions.length && (
                <small>{t("Geen Pokémon beschikbaar.")}</small>
              )}
            </label>
          </div>
          {preferencesSaveError && <div className="form-message error-message" role="alert">{preferencesSaveError}</div>}
          {preferencesRefreshError && <div className="form-message error-message" role="alert">{preferencesRefreshError}</div>}
          {preferencesSaveMessage && <div className="form-message success-message" role="status">{preferencesSaveMessage}</div>}
          <button className="primary-button generate-button" type="submit" disabled={preferencesSaving || pokemonOptionsLoading}>
            {preferencesSaving ? t("Opslaan…") : t("Voorkeuren opslaan")}
          </button>
        </form>
      ) : !identityLoading && !authUserId ? (
        <p className="profile-preferences-prompt">{t("Log in via Beheer om je profielvoorkeuren aan te passen.")}</p>
      ) : null}
      <div className="member-group-heading hunter-caught-heading">
        <h3>{t("Gevangen shinies")} <span className="heading-count">({entries.length})</span></h3>
      </div>
      {entries.length ? (
        <div className="sprite-grid member-profile-grid">
          {entries.map((entry) => (
            <SpriteTile
              key={entry.id}
              entry={entry}
              onSelectHunter={() => onSelectHunter(hunter)}
            />
          ))}
        </div>
      ) : (
        <div className="empty-state"><CircleHelp size={22} /><strong>{t("Geen shinies gevonden")}</strong></div>
      )}
    </section>
  );
}

function Stat({ icon, value, label, onClick }) {
  const t = useT();
  const content = (
    <>
      <span className="stat-icon">{icon}</span>
      <div><strong>{value}</strong><span>{label}</span></div>
    </>
  );

  if (onClick) {
    return (
      <button className="stat stat-button" type="button" onClick={onClick} aria-label={`${label}: ${value}`}>
        {content}
      </button>
    );
  }

  return <div className="stat">{content}</div>;
}

function TeamStats({ shinies, members, totalEncounters, setView }) {
  const t = useT();
  const dexCount = new Set(shinies.map((entry) => entry.pokemonId)).size;

  return (
    <section className="stats-row" aria-label={t("Team statistieken")}>
      <Stat icon={<Sparkles size={18} />} value={String(shinies.length).padStart(2, "0")} label={t("TEAM SHINIES")} />
      <Stat icon={<Swords size={18} />} value={totalEncounters} label={t("ENCOUNTERS TOTAAL")} />
      <Stat
        icon={<BookOpen size={18} />}
        value={`${String(dexCount).padStart(2, "0")}/${DEX_SIZE}`}
        label={t("POKÉDEX-REGISTRATIES")}
        onClick={() => setView("dex")}
      />
      <Stat
        icon={<UserRound size={18} />}
        value={String(members.length).padStart(2, "0")}
        label={t("TEAMLEDEN")}
        onClick={() => setView("trainers")}
      />
    </section>
  );
}

function SpriteTile({ entry, onSelectHunter, showTrainer = false }) {
  const t = useT();
  const infoId = `sprite-info-${entry.id}`;
  const [popoverLeft, setPopoverLeft] = useState(null);

  function positionPopover(event) {
    const tile = event.currentTarget;
    const tileRect = tile.getBoundingClientRect();
    const popoverWidth = Math.min(260, window.innerWidth - 16);
    const desiredLeft = tileRect.left + (tileRect.width - popoverWidth) / 2;
    const viewportLeft = Math.max(8, Math.min(desiredLeft, window.innerWidth - popoverWidth - 8));
    setPopoverLeft(viewportLeft - tileRect.left);
  }

  function handleClick(event) {
    onSelectHunter();
    if (event.detail > 0) event.currentTarget.blur();
  }

  return (
    <article className="sprite-tile" onMouseEnter={positionPopover} onFocus={positionPopover}>
      <button
        className="sprite-button"
        type="button"
        aria-label={t("Bekijk de shinies van {trainer}; shiny {pokemon}", { trainer: entry.trainer, pokemon: entry.pokemon })}
        aria-describedby={infoId}
        onClick={handleClick}
      >
        <PokemonSprite id={entry.pokemonId} name={`Shiny ${entry.pokemon}`} loading="lazy" />
      </button>
      {showTrainer && (
        <button
          type="button"
          className="sprite-trainer"
          title={entry.trainer}
          onClick={onSelectHunter}
        >
          {entry.trainer}
        </button>
      )}
      <div className="sprite-popover" id={infoId} role="tooltip" style={popoverLeft === null ? undefined : { left: popoverLeft }}>
        <div className="sprite-popover-heading">
          <h3>{entry.pokemon}</h3>
        </div>
        <p>{t("Gevangen door")} <strong>{entry.trainer}</strong></p>
        <ShinyDetails entry={entry} />
      </div>
    </article>
  );
}

function ShinyDetails({ entry }) {
  const t = useT();
  const ivDescription = IV_STATS.map(({ key, name }) => `${t(name)} ${entry.ivs[key]}`).join(", ");

  return (
    <div className="detail-grid">
      <Detail label={t("ENCOUNTERS")} value={formatEncounterCount(entry.encounters, t.locale)} />
      <Detail label={t("METHODE")} value={t(entry.method)} />
      <Detail label={t("LOCATIE")} value={entry.location} />
      <Detail label={t("DATUM")} value={formatDate(entry.date, t.locale)} />
      <Detail label={t("NATURE")} value={t(entry.nature)} />
      <div className="detail iv-detail">
        <span>{t("IVs · HP / Atk / Def / SpA / SpD / Spe")}</span>
        <IvValues ivs={entry.ivs} ariaLabel={ivDescription} />
      </div>
    </div>
  );
}

function Detail({ label, value }) {
  return <div className="detail"><span>{label}</span><strong>{value}</strong></div>;
}

function IvValues({ ivs, ariaLabel }) {
  return (
    <strong className="iv-values" aria-label={ariaLabel}>
      {IV_STATS.map(({ key }, index) => (
        <span key={key}>
          {index > 0 && <span className="iv-separator"> / </span>}
          <span className={Number(ivs[key]) === 31 ? "iv-perfect" : Number(ivs[key]) === 0 ? "iv-zero" : "iv-normal"}>
            {ivs[key]}
          </span>
        </span>
      ))}
    </strong>
  );
}

function DexView({
  dexSpecies,
  shinies,
  members,
  totalEncounters,
  setView,
  failedEncounters,
  failedLoading,
  failedLoadError,
}) {
  const t = useT();
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const failedByPokemon = new Map();
  failedEncounters.forEach((encounter) => {
    if (!dexSpecies.has(encounter.pokemonId) && !failedByPokemon.has(encounter.pokemonId)) {
      failedByPokemon.set(encounter.pokemonId, encounter);
    }
  });
  const species = Array.from({ length: DEX_SIZE }, (_, index) => index + 1)
    .map((pokemonId) => ({
      pokemonId,
      entry: dexSpecies.get(pokemonId),
      failed: failedByPokemon.get(pokemonId),
    }))
    .filter(({ entry, failed }) => filter === "all"
      || (filter === "caught" && entry)
      || (filter === "failed" && failed)
      || (filter === "missing" && !entry && !failed))
    .filter(({ pokemonId, entry, failed }) => {
      const name = entry?.pokemon ?? failed?.pokemon ?? "";
      return !query
        || String(pokemonId).includes(query.trim())
        || name.toLowerCase().includes(query.trim().toLowerCase());
    });
  const regionSections = REGIONS.map((region) => {
    const regionSpecies = species.filter(({ pokemonId }) => pokemonId >= region.start && pokemonId <= region.end);
    let caughtCount = 0;
    let failedCount = 0;
    for (let pokemonId = region.start; pokemonId <= region.end; pokemonId += 1) {
      if (dexSpecies.has(pokemonId)) caughtCount += 1;
      else if (failedByPokemon.has(pokemonId)) failedCount += 1;
    }
    return {
      ...region,
      species: regionSpecies,
      caughtCount,
      failedCount,
      total: region.end - region.start + 1,
    };
  }).filter((region) => region.species.length > 0 || (!query && filter === "all"));

  return (
    <section className="dex-page">
      <TeamStats
        shinies={shinies}
        members={members}
        totalEncounters={totalEncounters}
        setView={setView}
      />
      <div className="dex-hero">
        <div className="eyebrow section-eyebrow">{t("TSS POKÉDEX")}</div>
        <h1>{t("Shiny Pokédex")}</h1>
        <div className="dex-progress-card">
          <div className="progress-copy">
            <span>{t("POKÉDEX-REGISTRATIES")}</span>
            <strong>{String(dexSpecies.size).padStart(2, "0")}<small> / {DEX_SIZE}</small></strong>
          </div>
          <div className="progress-track">
            <span style={{ width: `${(dexSpecies.size / DEX_SIZE) * 100}%` }} />
          </div>
        </div>
      </div>
      <div className="dex-legend" aria-label={t("Pokédex status")}>
        <span><i className="dex-legend-swatch caught" /> {t("Gevangen")}</span>
        <span><i className="dex-legend-swatch failed" /> {t("Gefaalde shiny")}</span>
      </div>
      {failedLoadError && (
        <div className="form-message error-message" role="alert">
          {t("Gefaalde shiny-ontmoetingen konden niet worden geladen: {error}", { error: failedLoadError })}
        </div>
      )}
      {failedLoading && <p className="pokemon-load-message" role="status">{t("Gefaalde ontmoetingen laden…")}</p>}
      <div className="dex-controls">
        <div className="filters">
          <label className="search-field">
            <Search size={16} />
            <input
              aria-label={t("Zoek in shiny Pokédex")}
              placeholder={t("Zoek Pokédexnummer of naam...")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <kbd>/</kbd>
          </label>
          <label className="select-field">
            <select aria-label={t("Filter Pokédex")} value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option value="all">{t("Alle Pokémon")}</option>
              <option value="caught">{t("Gevangen")}</option>
              <option value="failed">{t("Mislukt")}</option>
              <option value="missing">{t("Nog te vinden")}</option>
            </select>
            <ChevronDown size={15} />
          </label>
        </div>
      </div>
      {regionSections.map((region) => (
        <section className="dex-region" key={region.name}>
          <div className="dex-region-heading">
            <h2>
              {region.name}{" "}
              <span className="heading-count">
                ({String(region.caughtCount).padStart(2, "0")}/{region.total} {t("gevangen")}
                {region.failedCount > 0 && ` · ${region.failedCount} ${t("gefaald")}`})
              </span>
            </h2>
          </div>
          <div className="dex-grid">
            {region.species.map(({ pokemonId, entry, failed }) => {
              const pokemon = entry ?? failed;
              const statusClass = entry ? "discovered" : failed ? "failed" : "";
              const title = entry
                ? `Shiny ${entry.pokemon} — ${t("Gevangen door")} ${entry.trainer}`
                : failed
                  ? `Shiny ${failed.pokemon} — ${t("Gefaald door")} ${failed.trainer}${failed.date ? ` ${t("op")} ${formatDate(failed.date, t.locale)}` : ""}`
                  : `#${String(pokemonId).padStart(3, "0")} ${t("nog niet gevonden")}`;

              return (
                <article className={`dex-cell ${statusClass}`} key={pokemonId} title={title}>
                  <span className="dex-number">#{String(pokemonId).padStart(3, "0")}</span>
                  {pokemon
                    ? <PokemonSprite id={pokemonId} name={`Shiny ${pokemon.pokemon}`} loading="lazy" />
                    : <DexSilhouette id={pokemonId} />}
                  <span className="dex-name">{pokemon?.pokemon ?? "???"}</span>
                  {entry && <span className="dex-found"><Check size={10} /></span>}
                  {failed && <span className="dex-failed"><X size={10} /></span>}
                </article>
              );
            })}
          </div>
        </section>
      ))}
      {!species.length && (
        <div className="empty-state"><CircleHelp size={22} /><strong>{t("Niets gevonden")}</strong><span>{t("Probeer een ander nummer of een andere naam.")}</span></div>
      )}
    </section>
  );
}

function FailedShinyManager({ onChanged, reloadKey }) {
  const t = useT();
  const [encounters, setEncounters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [deletingId, setDeletingId] = useState("");

  async function loadEncounters() {
    setLoading(true);
    setLoadError("");
    try {
      const { data, error } = await supabase
        .from("failed_shiny_encounters")
        .select("id,pokemon_id,pokemon,trainer,date,created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setEncounters(data ?? []);
      return true;
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Onbekende fout.");
      return false;
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEncounters();
  }, [reloadKey]);

  async function deleteEncounter(encounter) {
    if (!window.confirm(t("Weet je zeker dat je de mislukte ontmoeting met {pokemon} wilt verwijderen?", { pokemon: encounter.pokemon }))) return;
    setDeletingId(encounter.id);
    setLoadError("");
    try {
      const { error } = await supabase
        .from("failed_shiny_encounters")
        .delete()
        .eq("id", encounter.id);
      if (error) throw error;
      await onChanged();
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Onbekende fout.");
    } finally {
      setDeletingId("");
    }
  }

  return (
    <section className="admin-management-section">
      <div className="management-section-heading">
        <div>
          <h2>{t("Gefaalde ontmoetingen")}</h2>
          <p>{t("Gefaalde ontmoetingen verschijnen rood in de Pokédex en tellen niet mee als gevangen.")}</p>
        </div>
      </div>
      {loadError && <div className="form-message error-message" role="alert">{t("Ontmoetingen laden of verwijderen mislukt: {error}", { error: loadError })}</div>}
      {loading ? (
        <div className="configuration-notice" role="status">{t("Gefaalde ontmoetingen laden…")}</div>
      ) : encounters.length ? (
        <div className="review-list failed-encounter-list">
          {encounters.map((encounter) => (
            <article className="review-card failed-encounter-card" key={encounter.id}>
              <div className="review-card-heading">
                <PokemonSprite id={encounter.pokemon_id} name={`Shiny ${encounter.pokemon}`} loading="lazy" />
                <div className="review-title">
                  <h2>{encounter.pokemon}</h2>
                  <p>{encounter.trainer} · {encounter.date ? formatDate(encounter.date, t.locale) : t("datum onbekend")}</p>
                </div>
                <button
                  type="button"
                  className="reject-button"
                  disabled={deletingId === encounter.id}
                  onClick={() => deleteEncounter(encounter)}
                >
                  <Trash2 size={14} /> {deletingId === encounter.id ? t("Verwijderen…") : t("Verwijderen")}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state"><CircleHelp size={22} /><strong>{t("Geen gefaalde ontmoetingen")}</strong><span>{t("Kies hierboven \"Gefaald\" in het invoerformulier.")}</span></div>
      )}
    </section>
  );
}

function ShinyEditor({
  adminUser,
  initialEntry,
  teamMembers,
  teamMembersLoading,
  teamMembersError,
  onSaved,
  onFailedShinySaved,
  onCancel,
}) {
  const t = useT();
  const isSuperAdmin = adminUser.role === "super_admin";
  const defaultTrainer = isSuperAdmin ? "" : (adminUser.game_username?.trim() ?? "");
  const [form, setForm] = useState(() => initialEntry ? {
    pokemon: initialEntry.pokemon,
    pokemonId: String(initialEntry.pokemonId),
    trainer: isSuperAdmin ? initialEntry.trainer : defaultTrainer,
    encounters: initialEntry.encounters == null ? "" : String(initialEntry.encounters),
    location: initialEntry.location,
    result: "caught",
    method: initialEntry.method,
    date: initialEntry.date,
    nature: initialEntry.nature,
    ivs: Object.fromEntries(IV_STATS.map(({ key }) => [key, String(initialEntry.ivs[key])])),
  } : {
    ...createEmptySubmission(),
    trainer: defaultTrainer,
  });
  const [pokemonOptions, setPokemonOptions] = useState([]);
  const [pokemonStatus, setPokemonStatus] = useState("loading");
  const [pokemonError, setPokemonError] = useState("");
  const [reloadPokemonList, setReloadPokemonList] = useState(0);
  const [selectionError, setSelectionError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [refreshError, setRefreshError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");

  useEffect(() => {
    if (!supabase) {
      setPokemonStatus("unavailable");
      return undefined;
    }

    const controller = new AbortController();
    async function loadPokemonOptions() {
      setPokemonStatus("loading");
      setPokemonError("");
      try {
        setPokemonOptions(await fetchPokemonOptions(controller.signal));
        setPokemonStatus("ready");
      } catch (error) {
        if (error.name === "AbortError") return;
        setPokemonError(error instanceof Error ? error.message : "Unknown error.");
        setPokemonStatus("error");
      }
    }

    loadPokemonOptions();
    return () => controller.abort();
  }, [reloadPokemonList]);

  const selectedPokemon = pokemonOptions.find(
    (pokemon) => pokemon.pokemonId === Number(form.pokemonId) && pokemon.name === form.pokemon,
  );
  const memberOptions = [...new Set([...teamMembers, ...(initialEntry ? [initialEntry.trainer] : [])])];

  function updateForm(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function renderInput(field, label, placeholder, type = "text", required = true, suggestions = [], readOnly = false) {
    const listId = suggestions.length ? `${field}-suggestions` : undefined;
    return (
      <label className="form-field" key={field}>
        <span>{label}</span>
        <input
          type={type}
          required={required}
          min={type === "number" ? "1" : undefined}
          maxLength={field === "trainer" ? 80 : field === "location" ? 120 : undefined}
          list={listId}
          readOnly={readOnly}
          value={form[field]}
          placeholder={placeholder}
          onChange={(event) => updateForm(field, event.target.value)}
        />
        {listId && <datalist id={listId}>{suggestions.map((value) => <option key={value} value={value} />)}</datalist>}
      </label>
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError("");
    setRefreshError("");
    setSaveMessage("");

    if (!selectedPokemon) {
      setSelectionError(t("Kies een Pokémon uit de PokéAPI-suggesties."));
      return;
    }
    const trainer = isSuperAdmin ? form.trainer.trim() : defaultTrainer;
    if (!trainer) {
      setSubmitError(t("Dit account heeft geen in-game naam ingesteld."));
      return;
    }
    setSelectionError("");
    setSubmitting(true);

    try {
      if (form.result === "failed") {
        const { error } = await supabase.from("failed_shiny_encounters").insert({
          owner_id: adminUser.id,
          pokemon_id: Number(form.pokemonId),
          pokemon: form.pokemon,
          trainer,
          date: form.date || null,
        });
        if (error) throw error;
        setSaveMessage(t("Gefaald opgeslagen in de Shiny Pokédex."));
        setForm({
          ...createEmptySubmission(),
          trainer: defaultTrainer,
        });
        try {
          await onFailedShinySaved();
        } catch (error) {
          setRefreshError(t("De ontmoeting is opgeslagen, maar de Pokédex kon niet worden vernieuwd: {error}", {
            error: error instanceof Error ? error.message : t("Onbekende fout."),
          }));
        }
        return;
      }

      const shinyData = {
        pokemon_id: Number(form.pokemonId),
        pokemon: form.pokemon,
        trainer,
        encounters: form.encounters.trim() ? Number(form.encounters) : null,
        location: form.location.trim() || "Unknown",
        method: form.method,
        date: form.date,
        nature: form.nature,
        ivs: Object.fromEntries(IV_STATS.map(({ key }) => [key, Number(form.ivs[key])])),
      };
      const result = initialEntry
        ? await supabase.from("shiny_submissions").update(shinyData).eq("id", initialEntry.databaseId)
        : await supabase.from("shiny_submissions").insert({
          ...shinyData,
          owner_id: adminUser.id,
          status: "approved",
          reviewed_at: new Date().toISOString(),
          reviewed_by: adminUser.id,
        });
      const { error } = result;
      if (error) throw error;
      setSaveMessage(initialEntry ? t("Wijzigingen opgeslagen.") : t("Shiny toegevoegd aan de collectie."));
      await onSaved();
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : t("Onbekende fout."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="shiny-editor">
      <form className="admin-form submission-form" onSubmit={handleSubmit}>
          <h2>{initialEntry ? t("Shiny wijzigen") : t("Shiny toevoegen")}</h2>
          <div className="form-grid">
            <div className="pokemon-selection">
              <label className="form-field">
                <span>{t("Pokémon uit PokéAPI (Gen I–V)")}</span>
                <input
                  type="text"
                  required
                  list="pokemon-options"
                  disabled={pokemonStatus !== "ready"}
                  value={form.pokemon}
                  placeholder={pokemonStatus === "ready" ? t("Typ om te zoeken...") : t("Pokémonlijst laden…")}
                  aria-describedby="pokemon-help"
                  onChange={(event) => {
                    const value = event.target.value;
                    const match = pokemonOptions.find((pokemon) => pokemon.name.toLowerCase() === value.trim().toLowerCase());
                    setForm((current) => ({
                      ...current,
                      pokemon: match ? match.name : value,
                      pokemonId: match ? String(match.pokemonId) : "",
                    }));
                    if (match) setSelectionError("");
                  }}
                />
                <datalist id="pokemon-options">
                  {pokemonOptions.map(({ pokemonId, name }) => <option key={pokemonId} value={name} />)}
                </datalist>
              </label>
              {selectedPokemon && (
                <div className="pokemon-selection-preview">
                  <PokemonSprite id={selectedPokemon.pokemonId} name={`Shiny ${selectedPokemon.name}`} loading="lazy" />
                </div>
              )}
              {pokemonStatus === "loading" && <p className="pokemon-load-message" role="status">{t("Pokémonlijst laden uit PokéAPI…")}</p>}
              {pokemonStatus === "ready" && <p className="pokemon-load-message" id="pokemon-help">{t("Kies een Pokémon uit de PokéAPI-suggesties.")}</p>}
              {pokemonStatus === "error" && (
                <div className="pokemon-load-error" role="alert">
                  <span>{t("Pokémonlijst laden mislukt: {error}", { error: pokemonError })}</span>
                  <button type="button" onClick={() => setReloadPokemonList((attempt) => attempt + 1)}>{t("Opnieuw proberen")}</button>
                </div>
              )}
              {selectionError && <p className="field-error" role="alert">{selectionError}</p>}
            </div>
            {isSuperAdmin ? (
              <>
                <label className="form-field">
                  <span>{t("Lid met account")}</span>
                  <select
                    required
                    value={form.trainer}
                    disabled={teamMembersLoading || (!memberOptions.length && !initialEntry)}
                    onChange={(event) => updateForm("trainer", event.target.value)}
                  >
                    <option value="">{t("Selecteer een teamlid")}</option>
                    {memberOptions.map((member) => <option key={member}>{member}</option>)}
                  </select>
                </label>
                {teamMembersLoading && <p className="pokemon-load-message" role="status">{t("Teamleden met een account laden…")}</p>}
                {teamMembersError && <p className="pokemon-load-error" role="alert">{t("Teamleden laden mislukt: {error}", { error: teamMembersError })}</p>}
                {!teamMembersLoading && !teamMembersError && !memberOptions.length && (
                  <p className="field-error" role="alert">{t("Er zijn nog geen goedgekeurde teamaccounts met een in-game naam.")}</p>
                )}
              </>
            ) : !defaultTrainer ? (
              <p className="field-error" role="alert">{t("Dit account heeft geen in-game naam ingesteld.")}</p>
            ) : null}
            {!initialEntry && (
              <label className="form-field">
                <span>{t("Resultaat")}</span>
                <select
                  value={form.result}
                  onChange={(event) => {
                    const result = event.target.value;
                    setForm((current) => ({
                      ...current,
                      result,
                      date: result === "failed" ? "" : current.date,
                    }));
                  }}
                >
                  <option value="caught">{t("Gevangen")}</option>
                  <option value="failed">{t("Gefaald")}</option>
                </select>
              </label>
            )}
            {form.result === "caught" && (
              <>
                {renderInput("encounters", t("Aantal encounters"), t("Unknown (optioneel)"), "number", false)}
                {renderInput("location", t("Catch location"), "Unknown", "text", false)}
                <label className="form-field">
                  <span>{t("Encounter soort")}</span>
                  <select required value={form.method} onChange={(event) => updateForm("method", event.target.value)}>
                    {METHODS.map((method) => <option key={method} value={method}>{t(method)}</option>)}
                  </select>
                </label>
              </>
            )}
            <label className="form-field">
              <span>{form.result === "caught" ? t("Catchdatum") : t("Datum (optioneel)")}</span>
              <input
                type="date"
                required={form.result === "caught"}
                value={form.date}
                onChange={(event) => updateForm("date", event.target.value)}
              />
            </label>
            {form.result === "caught" && (
              <>
                <label className="form-field">
                  <span>{t("NATURE")}</span>
                  <select required value={form.nature} onChange={(event) => updateForm("nature", event.target.value)}>
                    <option value="">{t("Selecteer nature")}</option>
                    {NATURES.map((nature) => <option key={nature}>{nature}</option>)}
                  </select>
                </label>
                <div className="iv-form-group">
                  <span>{t("IVs (0–31)")}</span>
                  <div className="iv-input-grid">
                    {IV_STATS.map(({ key, label }) => (
                      <label className="form-field iv-form-field" key={key}>
                        <span>{label}</span>
                        <input
                          type="number"
                          min="0"
                          max="31"
                          step="1"
                          required
                          className={Number(form.ivs[key]) === 31 ? "iv-perfect" : Number(form.ivs[key]) === 0 ? "iv-zero" : "iv-normal"}
                          value={form.ivs[key]}
                          aria-label={`${label} IV`}
                          onChange={(event) => setForm((current) => ({
                            ...current,
                            ivs: { ...current.ivs, [key]: event.target.value },
                          }))}
                        />
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
          {submitError && <div className="form-message error-message" role="alert">{t("Opslaan mislukt: {error}", { error: submitError })}</div>}
          {refreshError && <div className="form-message error-message" role="alert">{refreshError}</div>}
          {saveMessage && <div className="form-message success-message" role="status">{saveMessage}</div>}
          <button className="primary-button generate-button" type="submit" disabled={pokemonStatus !== "ready" || submitting || (!isSuperAdmin && !defaultTrainer)}>
            <Plus size={16} /> {submitting ? t("Opslaan…") : initialEntry ? t("Wijzigingen opslaan") : form.result === "failed" ? t("Mislukte ontmoeting toevoegen") : t("Shiny toevoegen")} <ArrowRight size={16} />
          </button>
          {initialEntry && <button className="secondary-button cancel-edit-button" type="button" onClick={onCancel}>{t("Annuleren")}</button>}
      </form>
    </div>
  );
}

function AdminView({ onApproved, onFailedEncountersChanged, memberPreferences, onPreferencesChanged, onTeamMembersChanged }) {
  const t = useT();
  const editorHeadingRef = useRef(null);
  const [authState, setAuthState] = useState("loading");
  const [adminUser, setAdminUser] = useState(null);
  const [failedEncountersReloadKey, setFailedEncountersReloadKey] = useState(0);
  const [authMode, setAuthMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [verificationNote, setVerificationNote] = useState("");
  const [authError, setAuthError] = useState("");
  const [signupError, setSignupError] = useState("");
  const [signupMessage, setSignupMessage] = useState("");
  const [signupLoading, setSignupLoading] = useState(false);
  const [requests, setRequests] = useState([]);
  const [backupWorking, setBackupWorking] = useState(false);
  const [backupError, setBackupError] = useState("");
  const [backupMessage, setBackupMessage] = useState("");
  const [restoreBackup, setRestoreBackup] = useState(null);
  const [teamRequests, setTeamRequests] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [teamMembersLoading, setTeamMembersLoading] = useState(true);
  const [teamMembersError, setTeamMembersError] = useState("");
  const [requestLoading, setRequestLoading] = useState(false);
  const [requestError, setRequestError] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [reviewMessage, setReviewMessage] = useState("");
  const [reviewingId, setReviewingId] = useState("");
  const [reviewingTeamRequestId, setReviewingTeamRequestId] = useState("");
  const [statusFilter, setStatusFilter] = useState("pending");
  const [superAdminSection, setSuperAdminSection] = useState("shinies");
  const [editingEntry, setEditingEntry] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [resetUsername, setResetUsername] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [confirmResetPassword, setConfirmResetPassword] = useState("");
  const [passwordResetLoading, setPasswordResetLoading] = useState(false);
  const [passwordResetError, setPasswordResetError] = useState("");
  const [passwordResetMessage, setPasswordResetMessage] = useState("");
  const [deleteMemberUsername, setDeleteMemberUsername] = useState("");
  const [deleteMemberLoading, setDeleteMemberLoading] = useState(false);
  const [deleteMemberError, setDeleteMemberError] = useState("");
  const [deleteMemberMessage, setDeleteMemberMessage] = useState("");
  const [preferencePokemonOptions, setPreferencePokemonOptions] = useState([]);
  const [preferencePokemonLoading, setPreferencePokemonLoading] = useState(false);
  const [preferencePokemonError, setPreferencePokemonError] = useState("");
  const [preferencePokemonReloadKey, setPreferencePokemonReloadKey] = useState(0);
  const [dreamPokemonName, setDreamPokemonName] = useState("");
  const [preferencesSaving, setPreferencesSaving] = useState(false);
  const [preferencesSaveError, setPreferencesSaveError] = useState("");
  const [preferencesRefreshError, setPreferencesRefreshError] = useState("");
  const [preferencesSaveMessage, setPreferencesSaveMessage] = useState("");
  const ownMemberPreference = memberPreferences.find(
    (preference) => preference.trainer?.trim().toLowerCase() === adminUser?.game_username?.trim().toLowerCase(),
  );

  async function refreshFailedShinies() {
    setFailedEncountersReloadKey((key) => key + 1);
    await onFailedEncountersChanged();
  }

  async function loadRequests(includeTeamRequests = adminUser?.role === "super_admin") {
    if (!supabase) return;
    setRequestLoading(true);
    setRequestError("");
    try {
      const { data, error } = await supabase
        .from("shiny_submissions")
        .select("id,owner_id,pokemon_id,pokemon,trainer,encounters,location,method,date,nature,ivs,status,created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      const rows = data ?? [];
      setRequests(rows);

      if (includeTeamRequests) {
        const { data: accessRequests, error: accessError } = await supabase
          .from("team_access_requests")
          .select("id,user_id,game_username,verification_note,status,created_at")
          .eq("status", "pending")
          .order("created_at", { ascending: false });
        if (accessError) throw accessError;
        setTeamRequests(accessRequests ?? []);
      } else {
        setTeamRequests([]);
      }
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : t("Onbekende fout."));
    } finally {
      setRequestLoading(false);
    }
  }

  async function downloadShinyBackup() {
    setBackupError("");
    setBackupMessage("");
    setBackupWorking(true);
    try {
      if (!supabase || adminUser?.role !== "super_admin") {
        throw new Error(t("Dit account mag geen shinyback-up maken."));
      }

      const { data, error } = await supabase.rpc("create_shiny_backup");
      if (error) throw error;
      if (
        data?.format !== SHINY_BACKUP_FORMAT
        || data.version !== SHINY_BACKUP_VERSION
        || !Array.isArray(data.data?.shiny_submissions)
        || !Array.isArray(data.data?.failed_shiny_encounters)
        || !Array.isArray(data.data?.member_shiny_preferences)
      ) {
        throw new Error(t("De back-up is ongeldig of onvolledig."));
      }

      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `team-sweetscent-shiny-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 0);
      setBackupMessage(t("Back-up gedownload."));
    } catch (error) {
      setBackupError(t("Back-up maken mislukt: {error}", {
        error: error instanceof Error ? error.message : t("Onbekende fout."),
      }));
    } finally {
      setBackupWorking(false);
    }
  }

  async function handleBackupFileChange(event) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setBackupError("");
    setBackupMessage("");
    setRestoreBackup(null);

    try {
      const backupData = JSON.parse(await file.text());
      if (
        backupData?.format !== SHINY_BACKUP_FORMAT
        || backupData.version !== SHINY_BACKUP_VERSION
        || !Array.isArray(backupData.data?.shiny_submissions)
        || !Array.isArray(backupData.data?.failed_shiny_encounters)
        || !Array.isArray(backupData.data?.member_shiny_preferences)
      ) {
        throw new Error(t("Dit bestand is geen geldige Team Sweetscent-back-up."));
      }
      setRestoreBackup({ fileName: file.name, data: backupData });
    } catch (error) {
      setBackupError(t("Back-upbestand laden mislukt: {error}", {
        error: error instanceof Error ? error.message : t("Onbekende fout."),
      }));
    } finally {
      input.value = "";
    }
  }

  async function restoreShinyBackup() {
    setBackupError("");
    setBackupMessage("");
    if (adminUser?.role !== "super_admin") {
      setBackupError(t("Dit account mag geen shinyback-up maken."));
      return;
    }
    if (!supabase) {
      setBackupError(t("Beheer is nog niet ingesteld. Configureer eerst de Supabase-URL en anon key."));
      return;
    }
    if (!restoreBackup) {
      setBackupError(t("Selecteer een JSON-back-up"));
      return;
    }

    const confirmation = window.prompt(t("Typ {word} om de huidige shinygegevens te vervangen door deze back-up.", {
      word: t("HERSTEL"),
    }));
    if (confirmation?.trim().toUpperCase() !== t("HERSTEL")) return;

    setBackupWorking(true);
    try {
      const { error } = await supabase.rpc("restore_shiny_backup", {
        p_backup: restoreBackup.data,
      });
      if (error) throw error;

      setBackupMessage(t("Back-up teruggezet."));
      try {
        await Promise.all([
          onApproved(),
          onFailedEncountersChanged(),
          onPreferencesChanged(),
        ]);
      } catch (error) {
        setBackupError(t("Back-up teruggezet, maar de gegevens op de site konden niet worden vernieuwd: {error}", {
          error: error instanceof Error ? error.message : t("Onbekende fout."),
        }));
      }
    } catch (error) {
      setBackupError(t("Back-up terugzetten mislukt: {error}", {
        error: error instanceof Error ? error.message : t("Onbekende fout."),
      }));
    } finally {
      setBackupWorking(false);
    }
  }

  async function loadTeamMembers() {
    setTeamMembersLoading(true);
    setTeamMembersError("");
    try {
      const { data, error } = await supabase.rpc("get_team_member_usernames");
      if (error) throw error;
      const usernames = [...new Set((data ?? [])
        .map((member) => member.game_username)
        .filter((name) => typeof name === "string" && name.trim()))];
      setTeamMembers(usernames);
    } catch (error) {
      setTeamMembers([]);
      setTeamMembersError(error instanceof Error ? error.message : t("Onbekende fout."));
    } finally {
      setTeamMembersLoading(false);
    }
  }

  async function saveMemberPreferences(changes) {
    setPreferencesSaveError("");
    setPreferencesRefreshError("");
    setPreferencesSaveMessage("");
    setPreferencesSaving(true);
    try {
      const currentPreferences = await fetchMemberShinyPreferences();
      const currentPreference = currentPreferences.find(
        (preference) => preference.trainer?.trim().toLowerCase() === adminUser?.game_username?.trim().toLowerCase(),
      );
      const favoriteShinyId = Object.prototype.hasOwnProperty.call(changes, "favoriteShinyId")
        ? changes.favoriteShinyId
        : currentPreference?.favorite_shiny_id ?? null;
      const dreamPokemonId = Object.prototype.hasOwnProperty.call(changes, "dreamPokemonId")
        ? changes.dreamPokemonId
        : currentPreference?.dream_pokemon_id ?? null;
      const { error } = await supabase.rpc("set_member_shiny_preferences", {
        p_favorite_shiny_id: favoriteShinyId,
        p_dream_pokemon_id: dreamPokemonId,
      });
      if (error) throw error;

      setPreferencesSaveMessage(t("Voorkeuren opgeslagen."));
      try {
        await onPreferencesChanged();
      } catch (error) {
        setPreferencesRefreshError(t("Voorkeur opgeslagen, maar vernieuwen mislukt: {error}", {
          error: error instanceof Error ? error.message : t("Onbekende fout."),
        }));
      }
    } catch (error) {
      setPreferencesSaveError(t("Voorkeuren opslaan mislukt: {error}", {
        error: error instanceof Error ? error.message : t("Onbekende fout."),
      }));
    } finally {
      setPreferencesSaving(false);
    }
  }

  async function saveDreamShiny(event) {
    event.preventDefault();
    setPreferencesSaveError("");
    setPreferencesRefreshError("");
    setPreferencesSaveMessage("");
    const selectedPokemon = preferencePokemonOptions.find(
      (pokemon) => pokemon.name.toLowerCase() === dreamPokemonName.trim().toLowerCase(),
    );
    if (dreamPokemonName.trim() && !selectedPokemon) {
      setPreferencesSaveError(t("Kies een Pokémon uit de PokéAPI-suggesties."));
      return;
    }
    await saveMemberPreferences({ dreamPokemonId: selectedPokemon?.pokemonId ?? null });
  }

  async function setFavoriteShiny(entry) {
    const isFavorite = ownMemberPreference?.favorite_shiny_id === entry.id;
    await saveMemberPreferences({ favoriteShinyId: isFavorite ? null : entry.id });
  }

  async function verifyAdmin(user) {
    const { data, error } = await supabase
      .from("admin_users")
      .select("user_id,role,game_username")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      const { data: request, error: requestError } = await supabase
        .from("team_access_requests")
        .select("status")
        .eq("user_id", user.id)
        .maybeSingle();
      if (requestError) throw requestError;
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
      if (request?.status === "pending") {
        throw new Error(t("Je teamaccount wacht nog op goedkeuring van de superadmin."));
      }
      if (request?.status === "rejected") {
        throw new Error(t("Je teamaccount is niet goedgekeurd. Neem contact op met de superadmin."));
      }
      throw new Error(t("Dit account heeft geen beheerrechten."));
    }
    setAdminUser({ ...user, role: data.role, game_username: data.game_username });
    setAuthState("admin");
    await Promise.all([
      loadRequests(data.role === "super_admin"),
      loadTeamMembers(),
    ]);
  }

  useEffect(() => {
    if (!adminUser?.id) {
      setPreferencePokemonOptions([]);
      setPreferencePokemonLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    setPreferencePokemonLoading(true);
    setPreferencePokemonError("");
    async function loadPreferencePokemonOptions() {
      try {
        setPreferencePokemonOptions(await fetchPokemonOptions(controller.signal));
      } catch (error) {
        if (error.name !== "AbortError") {
          setPreferencePokemonError(error instanceof Error ? error.message : "Unknown error.");
        }
      } finally {
        if (!controller.signal.aborted) setPreferencePokemonLoading(false);
      }
    }
    loadPreferencePokemonOptions();
    return () => controller.abort();
  }, [adminUser?.id, preferencePokemonReloadKey]);

  useEffect(() => {
    const dreamPokemon = preferencePokemonOptions.find(
      (pokemon) => pokemon.pokemonId === ownMemberPreference?.dream_pokemon_id,
    );
    if (dreamPokemon) setDreamPokemonName(dreamPokemon.name);
    else if (!ownMemberPreference?.dream_pokemon_id) setDreamPokemonName("");
  }, [ownMemberPreference?.dream_pokemon_id, preferencePokemonOptions]);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      if (!supabase) {
        setAuthState("unconfigured");
        return;
      }
      const { data, error } = await supabase.auth.getSession();
      if (!active) return;
      if (error) {
        setAuthError(error.message);
        setAuthState("signed-out");
        return;
      }
      if (!data.session) {
        setAuthState("signed-out");
        return;
      }
      try {
        await verifyAdmin(data.session.user);
      } catch (sessionError) {
        if (!active) return;
        setAdminUser(null);
        setAuthError(sessionError instanceof Error ? sessionError.message : t("Onbekende fout."));
        setAuthState("signed-out");
      }
    }
    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  async function handleLogin(event) {
    event.preventDefault();
    setAuthError("");
    setAuthState("authenticating");
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: authEmailForUsername(username),
        password,
      });
      if (error) throw error;
      await verifyAdmin(data.user);
    } catch (error) {
      setAdminUser(null);
      setAuthError(error instanceof Error ? error.message : t("Onbekende fout."));
      setAuthState("signed-out");
    }
  }

  async function handleSignup(event) {
    event.preventDefault();
    setSignupError("");
    setSignupMessage("");
    const cleanUsername = username.trim();
    const cleanVerificationNote = verificationNote.trim();
    if (!/^[A-Za-z0-9_.-]{2,32}$/.test(cleanUsername)) {
      setSignupError(t("Gebruik 2–32 tekens: letters, cijfers, punt, streepje of underscore."));
      return;
    }
    if (cleanVerificationNote.length < 5 || cleanVerificationNote.length > 500) {
      setSignupError(t("Vul 5–500 tekens in zodat de superadmin je kan herkennen."));
      return;
    }

    setSignupLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: authEmailForUsername(cleanUsername),
        password: signupPassword,
        options: { data: { game_username: cleanUsername } },
      });
      if (error) throw error;
      if (!data.user || !data.session) {
        throw new Error(t("Account aangemaakt, maar er is geen sessie. Controleer of e-mailbevestiging uitstaat in Supabase Auth."));
      }

      const { error: requestError } = await supabase.from("team_access_requests").insert({
        user_id: data.user.id,
        game_username: cleanUsername,
        verification_note: cleanVerificationNote,
        status: "pending",
      });
      if (requestError) {
        const { error: signOutError } = await supabase.auth.signOut();
        if (signOutError) {
          throw new Error(t("Account gemaakt, maar de aanvraag faalde ({requestError}) en uitloggen faalde ({signOutError}).", {
            requestError: requestError.message,
            signOutError: signOutError.message,
          }));
        }
        throw new Error(t("Account gemaakt, maar de toegangsaanvraag faalde: {error}. Neem contact op met de teambeheerder.", {
          error: requestError.message,
        }));
      }

      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        throw new Error(t("Je aanvraag is verstuurd, maar uitloggen is mislukt: {error}", { error: signOutError.message }));
      }
      setUsername("");
      setPassword("");
      setSignupPassword("");
      setVerificationNote("");
      setSignupMessage(t("Aanvraag verstuurd. Je kunt inloggen zodra de superadmin je account heeft goedgekeurd."));
    } catch (error) {
      setSignupError(error instanceof Error ? error.message : t("Onbekende fout."));
    } finally {
      setSignupLoading(false);
    }
  }

  async function handleLogout() {
    setAuthError("");
    const { error } = await supabase.auth.signOut();
    if (error) {
      setAuthError(error.message);
      return;
    }
    setAdminUser(null);
    setRequests([]);
    setTeamRequests([]);
    setTeamMembers([]);
    setEditingEntry(null);
    setResetUsername("");
    setResetPassword("");
    setConfirmResetPassword("");
    setPasswordResetError("");
    setPasswordResetMessage("");
    setDeleteMemberUsername("");
    setDeleteMemberError("");
    setDeleteMemberMessage("");
    setSuperAdminSection("shinies");
    setAuthState("signed-out");
  }

  async function resetTeamMemberPassword(event) {
    event.preventDefault();
    setPasswordResetError("");
    setPasswordResetMessage("");

    if (resetPassword.length < 6 || resetPassword.length > 128) {
      setPasswordResetError(t("Wachtwoord moet 6–128 tekens lang zijn."));
      return;
    }
    if (resetPassword !== confirmResetPassword) {
      setPasswordResetError(t("De wachtwoorden komen niet overeen."));
      return;
    }
    if (!window.confirm(t("Weet je zeker dat je het wachtwoord van {username} wilt resetten?", {
      username: resetUsername,
    }))) return;

    setPasswordResetLoading(true);
    try {
      const { error } = await supabase.functions.invoke("reset-member-password", {
        body: {
          game_username: resetUsername,
          new_password: resetPassword,
        },
      });
      if (error) {
        let message = error.message;
        if (error.context instanceof Response) {
          const responseBody = await error.context.clone().json();
          if (typeof responseBody?.error === "string") message = responseBody.error;
        }
        throw new Error(message);
      }

      setPasswordResetMessage(t("Wachtwoord voor {username} aangepast. Geef het nieuwe wachtwoord privé door.", {
        username: resetUsername,
      }));
      setResetPassword("");
      setConfirmResetPassword("");
    } catch (error) {
      setPasswordResetError(t("Wachtwoordreset mislukt: {error}", {
        error: error instanceof Error ? error.message : t("Onbekende fout."),
      }));
    } finally {
      setPasswordResetLoading(false);
    }
  }

  async function deleteTeamMember() {
    setDeleteMemberError("");
    setDeleteMemberMessage("");
    if (!deleteMemberUsername) return;

    const confirmation = window.prompt(t("Typ {username} om het account definitief te verwijderen.", {
      username: deleteMemberUsername,
    }));
    if (confirmation !== deleteMemberUsername) return;

    setDeleteMemberLoading(true);
    try {
      const { error } = await supabase.functions.invoke("delete-team-member", {
        body: { game_username: deleteMemberUsername },
      });
      if (error) {
        let message = error.message;
        if (error.context instanceof Response) {
          const responseBody = await error.context.clone().json();
          if (typeof responseBody?.error === "string") message = responseBody.error;
        }
        throw new Error(message);
      }

      const deletedUsername = deleteMemberUsername;
      setTeamMembers((current) => current.filter((member) => member !== deletedUsername));
      setDeleteMemberUsername("");
      setDeleteMemberMessage(t("Account van {username} definitief verwijderd. Shinyregistraties blijven behouden.", {
        username: deletedUsername,
      }));
      try {
        await Promise.all([
          loadTeamMembers(),
          onTeamMembersChanged(),
          onApproved(),
          onFailedEncountersChanged(),
          onPreferencesChanged(),
        ]);
      } catch (error) {
        setDeleteMemberError(t("Account verwijderd, maar vernieuwen is mislukt: {error}", {
          error: error instanceof Error ? error.message : t("Onbekende fout."),
        }));
      }
    } catch (error) {
      setDeleteMemberError(t("Account verwijderen mislukt: {error}", {
        error: error instanceof Error ? error.message : t("Onbekende fout."),
      }));
    } finally {
      setDeleteMemberLoading(false);
    }
  }

  async function reviewRequest(request, status) {
    setReviewError("");
    setReviewMessage("");
    setReviewingId(request.id);
    try {
      const { data, error } = await supabase
        .from("shiny_submissions")
        .update({
          owner_id: adminUser.id,
          status,
          reviewed_at: new Date().toISOString(),
          reviewed_by: adminUser.id,
        })
        .eq("id", request.id)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error(t("Deze aanvraag is niet meer in behandeling. Ververs de lijst."));
      setReviewMessage(t(
        status === "approved" ? "{pokemon} is goedgekeurd." : "{pokemon} is afgewezen.",
        { pokemon: request.pokemon },
      ));
      await loadRequests(adminUser.role === "super_admin");
      if (status === "approved") {
        try {
          await onApproved();
        } catch (error) {
          setReviewError(t("De shiny is goedgekeurd, maar de collectie kon niet worden ververst: {error}", { error: error.message }));
        }
      }

    } catch (error) {
      setReviewError(error instanceof Error ? error.message : t("Onbekende fout."));
    } finally {
      setReviewingId("");
    }
  }

  async function reviewTeamRequest(request, approve) {
    setReviewError("");
    setReviewMessage("");
    setReviewingTeamRequestId(request.id);
    try {
      const { error } = await supabase.rpc("review_team_access_request", {
        p_request_id: request.id,
        p_approve: approve,
      });
      if (error) throw error;
      setReviewMessage(approve
        ? t("{username} heeft toegang gekregen.", { username: request.game_username })
        : t("De aanvraag van {username} is afgewezen.", { username: request.game_username }));
      await loadRequests(true);
      if (approve) {
        await loadTeamMembers();
        try {
          await onTeamMembersChanged();
        } catch (error) {
          setReviewError(t("Toegang is goedgekeurd, maar de teamledenlijst kon niet worden vernieuwd: {error}", {
            error: error instanceof Error ? error.message : t("Onbekende fout."),
          }));
        }
      }
    } catch (error) {
      setReviewError(error instanceof Error ? error.message : t("Onbekende fout."));
    } finally {
      setReviewingTeamRequestId("");
    }
  }

  const visibleRequests = requests.filter((request) => statusFilter === "all" || request.status === statusFilter);
  const pendingCount = requests.filter((request) => request.status === "pending").length;
  const managedShinies = requests.filter(
    (request) => request.status === "approved"
      && (adminUser?.role === "super_admin" || request.owner_id === adminUser?.id),
  );
  async function handleSaved() {
    await loadRequests(adminUser.role === "super_admin");
    await onApproved();
    setEditingEntry(null);
  }

  async function deleteShiny(entry) {
    if (!window.confirm(t("Weet je zeker dat je {pokemon} wilt verwijderen?", { pokemon: entry.pokemon }))) return;
    setDeleteError("");
    try {
      const { error } = await supabase.from("shiny_submissions").delete().eq("id", entry.id);
      if (error) throw error;
      await handleSaved();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : t("Onbekende fout."));
    }
  }

  return (
    <section className="admin-page">
      <div className="admin-heading">
        <div className="eyebrow section-eyebrow">{t("BEHEER")}</div>
        <h1>{authState === "admin" ? t("Shiny beheer") : t("Beheerlogin")}</h1>
        {authState === "admin" && (
          <p>{t(adminUser?.role === "super_admin" ? "Beheer shinies, teamleden en back-ups." : "Beheer je eigen shinies.")}</p>
        )}
      </div>
      {!supabase ? (
        <div className="configuration-notice" role="status">
          {t("Beheer is nog niet ingesteld. Configureer eerst de Supabase-URL en anon key.")}
        </div>
      ) : authState === "loading" ? (
        <div className="configuration-notice" role="status">{t("Beheerderssessie laden…")}</div>
      ) : authState !== "admin" ? (
        authMode === "login" ? (
          <form className="admin-form admin-login-form" onSubmit={handleLogin}>
            <h2><LockKeyhole size={19} /> {t("Beheerlogin")}</h2>
            <label className="form-field">
              <span>{t("In-game username")}{t(" of bestaand admin-e-mailadres")}</span>
              <input autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} />
            </label>
            <label className="form-field">
              <span>{t("Wachtwoord")}</span>
              <input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
            </label>
            {authError && <div className="form-message error-message" role="alert">{t(authError)}</div>}
            <button className="primary-button generate-button" type="submit" disabled={authState === "authenticating"}>
              <LockKeyhole size={16} /> {authState === "authenticating" ? t("Inloggen…") : t("Inloggen")}
            </button>
            <p className="auth-switch">{t("Nog geen teamaccount?")} <button type="button" onClick={() => {
              setUsername("");
              setPassword("");
              setSignupPassword("");
              setVerificationNote("");
              setSignupError("");
              setSignupMessage("");
              setAuthMode("signup");
              setAuthError("");
            }}>{t("Account aanvragen")}</button></p>
          </form>
        ) : (
          <form className="admin-form admin-login-form" autoComplete="off" onSubmit={handleSignup}>
            <h2>{t("Teamaccount aanvragen")}</h2>
            <p className="auth-description">{t("Gebruik je in-game username. De superadmin keurt elke aanvraag handmatig goed.")}</p>
            <label className="form-field">
              <span>{t("In-game username")}</span>
              <input
                autoComplete="off"
                required
                minLength="2"
                maxLength="32"
                pattern="[A-Za-z0-9_.-]{2,32}"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />
            </label>
            <label className="form-field">
              <span>{t("Wachtwoord (minimaal 6 tekens)")}</span>
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength="6"
                value={signupPassword}
                onChange={(event) => setSignupPassword(event.target.value)}
              />
            </label>
            <label className="form-field">
              <span>{t("Hoe kan ik je herkennen?")}</span>
              <textarea
                required
                minLength="5"
                maxLength="500"
                rows="3"
                value={verificationNote}
                onChange={(event) => setVerificationNote(event.target.value)}
              />
            </label>
            {signupError && <div className="form-message error-message" role="alert">{t(signupError)}</div>}
            {signupMessage && <div className="form-message success-message" role="status">{signupMessage}</div>}
            <button className="primary-button generate-button" type="submit" disabled={signupLoading}>
              <Plus size={16} /> {signupLoading ? t("Aanvragen…") : t("Account aanvragen")}
            </button>
            <p className="auth-switch">{t("Al een account?")} <button type="button" onClick={() => {
              setUsername("");
              setPassword("");
              setSignupPassword("");
              setVerificationNote("");
              setSignupError("");
              setSignupMessage("");
              setAuthMode("login");
            }}>{t("Inloggen")}</button></p>
            <p className="auth-description">{t("Wachtwoord vergeten? Neem contact op met de superadmin voor een reset.")}</p>
          </form>
        )
      ) : (
        <>
          <div className="admin-security">
            <ShieldCheck size={20} />
            <div>
              <strong>{t("Ingelogd als")} {adminUser.game_username ?? adminUser.email}</strong>
              <span>
                {t(adminUser.role === "super_admin" ? "Superadmin · volledig beheer" : "Admin · beheer van eigen shinies")}
                {adminUser.role === "super_admin" && ` · ${t("{count} open aanvragen", { count: pendingCount })}`}
              </span>
            </div>
            <button type="button" className="secondary-button" onClick={handleLogout}><LogOut size={15} /> {t("Uitloggen")}</button>
          </div>
          {reviewMessage && <div className="form-message success-message" role="status">{reviewMessage}</div>}
          {reviewError && <div className="form-message error-message" role="alert">{t(reviewError)}</div>}
          {requestError && <div className="form-message error-message" role="alert">{t("Aanvragen laden mislukt: {error}", { error: requestError })}</div>}
          {deleteError && <div className="form-message error-message" role="alert">{t("Verwijderen mislukt: {error}", { error: deleteError })}</div>}
          {adminUser.role === "super_admin" && (
            <nav className="admin-section-tabs" aria-label={t("Beheersecties")}>
              {[
                { id: "shinies", label: "Shinybeheer", count: managedShinies.length },
                { id: "team", label: "Teambeheer", count: teamRequests.length },
                { id: "submissions", label: "Inzendingen", count: pendingCount },
                { id: "backup", label: "Back-up" },
              ].map(({ id, label, count }) => (
                <button
                  type="button"
                  key={id}
                  className={superAdminSection === id ? "admin-section-tab is-active" : "admin-section-tab"}
                  aria-pressed={superAdminSection === id}
                  onClick={() => setSuperAdminSection(id)}
                >
                  <span>{t(label)}</span>
                  {count !== undefined && <span className="admin-section-count">{count}</span>}
                </button>
              ))}
            </nav>
          )}
          {adminUser.role === "super_admin" && superAdminSection === "backup" && (
            <section className="admin-management-section shiny-backup-section">
              <div className="management-section-heading">
                <div>
                  <h2>{t("Shiny-back-up")}</h2>
                  <p>{t("Back-up van shinies, mislukte ontmoetingen en profielvoorkeuren. Wachtwoorden en accountgegevens zitten niet in het bestand.")}</p>
                </div>
              </div>
              <div className="backup-controls">
                <button
                  type="button"
                  className="primary-button"
                  onClick={downloadShinyBackup}
                  disabled={backupWorking}
                >
                  <Download size={16} />
                  {backupWorking ? t("Back-up maken…") : t("Back-up downloaden")}
                </button>
                <label className="form-field backup-file-field">
                  <span>{t("Back-upbestand laden (.json)")}</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    aria-label={t("Selecteer een JSON-back-up")}
                    onChange={handleBackupFileChange}
                    disabled={backupWorking}
                  />
                </label>
              </div>
              <p className="backup-warning">{t("Terugzetten vervangt de huidige shiny-inzendingen, mislukte ontmoetingen en profielvoorkeuren door de gegevens uit het bestand.")}</p>
              {restoreBackup && (
                <p className="backup-summary" role="status">
                  <strong>{restoreBackup.fileName}</strong><br />
                  {t("Bestand geladen: {shinies} shiny-inzendingen, {failures} mislukte ontmoetingen en {preferences} profielvoorkeuren.", {
                    shinies: formatNumber(restoreBackup.data.data.shiny_submissions.length, t.locale),
                    failures: formatNumber(restoreBackup.data.data.failed_shiny_encounters.length, t.locale),
                    preferences: formatNumber(restoreBackup.data.data.member_shiny_preferences.length, t.locale),
                  })}
                </p>
              )}
              {backupError && <div className="form-message error-message" role="alert">{backupError}</div>}
              {backupMessage && <div className="form-message success-message" role="status">{backupMessage}</div>}
              {restoreBackup && (
                <button
                  type="button"
                  className="reject-button backup-restore-button"
                  onClick={restoreShinyBackup}
                  disabled={backupWorking}
                >
                  <Upload size={15} />
                  {backupWorking ? t("Back-up terugzetten…") : t("Back-up terugzetten en huidige gegevens vervangen")}
                </button>
              )}
            </section>
          )}
          {adminUser.role === "super_admin" && superAdminSection === "team" && (
            <section className="admin-management-section">
              <div className="management-section-heading">
                <div>
                  <h2>{t("Teamaccount-aanvragen")} <span className="heading-count">({teamRequests.length})</span></h2>
                </div>
              </div>
              {requestLoading ? (
                <div className="configuration-notice" role="status">{t("Aanvragen laden…")}</div>
              ) : teamRequests.length ? (
                <div className="review-list">
                  {teamRequests.map((request) => (
                    <article className="review-card team-request-card" key={request.id}>
                      <div className="review-title">
                        <h2>{request.game_username}</h2>
                        <p>{t("Aangevraagd {date}", { date: formatDate(request.created_at.slice(0, 10), t.locale) })}</p>
                      </div>
                      <p className="team-request-note">
                        <strong>{t("Herkenningsinfo:")}</strong>{" "}
                        {request.verification_note || t("Niet ingevuld bij deze oudere aanvraag.")}
                      </p>
                      <div className="review-actions">
                        <button
                          type="button"
                          className="approve-button"
                          disabled={reviewingTeamRequestId === request.id}
                          onClick={() => reviewTeamRequest(request, true)}
                        >
                          <Check size={15} /> {t("Goedkeuren")}
                        </button>
                        <button
                          type="button"
                          className="reject-button"
                          disabled={reviewingTeamRequestId === request.id}
                          onClick={() => reviewTeamRequest(request, false)}
                        >
                          <X size={15} /> {t("Afwijzen")}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="empty-state"><CircleHelp size={22} /><strong>{t("Geen teamaanvragen")}</strong><span>{t("Nieuwe aanmeldingen verschijnen hier.")}</span></div>
              )}
            </section>
          )}
          {adminUser.role === "super_admin" && superAdminSection === "team" && (
            <section className="admin-management-section">
              <div className="management-section-heading">
                <div>
                  <h2>{t("Wachtwoord teamlid resetten")}</h2>
                  <p>{t("Kies een teamlid en voer het nieuwe wachtwoord twee keer in.")}</p>
                </div>
              </div>
              <form className="admin-form password-reset-form" onSubmit={resetTeamMemberPassword}>
                {teamMembersError && (
                  <div className="form-message error-message" role="alert">
                    {t("Teamleden laden mislukt: {error}", { error: teamMembersError })}
                  </div>
                )}
                <div className="form-grid">
                  <label className="form-field">
                    <span>{t("Lid met account")}</span>
                    <select
                      value={resetUsername}
                      required
                      disabled={teamMembersLoading || !teamMembers.length}
                      onChange={(event) => setResetUsername(event.target.value)}
                    >
                      <option value="">
                        {teamMembersLoading ? t("Teamleden met een account laden…") : t("Selecteer een teamlid")}
                      </option>
                      {teamMembers.map((member) => <option key={member} value={member}>{member}</option>)}
                    </select>
                  </label>
                  <label className="form-field">
                    <span>{t("Nieuw wachtwoord")}</span>
                    <input
                      type="password"
                      autoComplete="new-password"
                      minLength={6}
                      maxLength={128}
                      required
                      value={resetPassword}
                      onChange={(event) => setResetPassword(event.target.value)}
                    />
                  </label>
                  <label className="form-field">
                    <span>{t("Bevestig nieuw wachtwoord")}</span>
                    <input
                      type="password"
                      autoComplete="new-password"
                      minLength={6}
                      maxLength={128}
                      required
                      value={confirmResetPassword}
                      onChange={(event) => setConfirmResetPassword(event.target.value)}
                    />
                  </label>
                </div>
                {passwordResetError && <div className="form-message error-message" role="alert">{passwordResetError}</div>}
                {passwordResetMessage && <div className="form-message success-message" role="status">{passwordResetMessage}</div>}
                <button
                  className="primary-button generate-button"
                  type="submit"
                  disabled={passwordResetLoading || teamMembersLoading || !teamMembers.length}
                >
                  <LockKeyhole size={16} />
                  {passwordResetLoading ? t("Wachtwoord wordt aangepast…") : t("Wachtwoord resetten")}
                </button>
              </form>
            </section>
          )}
          {adminUser.role === "super_admin" && superAdminSection === "team" && (
            <section className="admin-management-section">
              <div className="management-section-heading">
                <div>
                  <h2>{t("Teamleden verwijderen")}</h2>
                  <p>{t("Een teamaccount verwijderen wist het account en profielvoorkeuren definitief. Shinyregistraties blijven zichtbaar met de hunternaam.")}</p>
                </div>
              </div>
              <div className="admin-form password-reset-form">
                {teamMembersError && (
                  <div className="form-message error-message" role="alert">
                    {t("Teamleden laden mislukt: {error}", { error: teamMembersError })}
                  </div>
                )}
                <div className="form-grid">
                  <label className="form-field">
                    <span>{t("Lid met account")}</span>
                    <select
                      value={deleteMemberUsername}
                      disabled={teamMembersLoading || !teamMembers.length || deleteMemberLoading}
                      onChange={(event) => setDeleteMemberUsername(event.target.value)}
                    >
                      <option value="">
                        {teamMembersLoading ? t("Teamleden met een account laden…") : t("Selecteer een teamlid")}
                      </option>
                      {teamMembers
                        .filter((member) => member.trim().toLowerCase() !== (adminUser.game_username ?? "").trim().toLowerCase())
                        .map((member) => <option key={member} value={member}>{member}</option>)}
                    </select>
                  </label>
                </div>
                {deleteMemberError && <div className="form-message error-message" role="alert">{deleteMemberError}</div>}
                {deleteMemberMessage && <div className="form-message success-message" role="status">{deleteMemberMessage}</div>}
                <button
                  type="button"
                  className="reject-button backup-restore-button"
                  onClick={deleteTeamMember}
                  disabled={deleteMemberLoading || teamMembersLoading || !deleteMemberUsername}
                >
                  <Trash2 size={15} />
                  {deleteMemberLoading ? t("Account wordt verwijderd…") : t("Account verwijderen")}
                </button>
              </div>
            </section>
          )}
          {(adminUser.role !== "super_admin" ? !requestLoading : superAdminSection === "shinies") && (
            <section className="admin-management-section">
              <div className="management-section-heading" ref={editorHeadingRef}>
                <div>
                  <h2>{editingEntry ? t("Shiny wijzigen") : t("Shiny toevoegen")}</h2>
                  <p>{t(adminUser.role === "super_admin" ? "Superadmin: je kunt alle shinies beheren." : "Nieuwe shinies worden aan jouw account gekoppeld.")}</p>
                </div>
              </div>
              <ShinyEditor
                key={editingEntry?.id ?? "new-shiny"}
                adminUser={adminUser}
                initialEntry={editingEntry ? formatSupabaseShiny(editingEntry) : null}
                teamMembers={teamMembers}
                teamMembersLoading={teamMembersLoading}
                teamMembersError={teamMembersError}
                onSaved={handleSaved}
                onFailedShinySaved={refreshFailedShinies}
                onCancel={() => setEditingEntry(null)}
              />
              <FailedShinyManager
                reloadKey={failedEncountersReloadKey}
                onChanged={refreshFailedShinies}
              />
              <div className="management-section-heading collection-management-heading">
                <div>
                  <h2>{t(adminUser.role === "super_admin" ? "Alle shinies" : "Mijn shinies")} <span className="heading-count">({managedShinies.length})</span></h2>
                </div>
              </div>
              {adminUser.game_username && (
                <form className="profile-preferences-form admin-dream-preference-form" onSubmit={saveDreamShiny}>
                  <h3>{t("Mijn dream shiny")}</h3>
                  <p>{t("Je kunt één Dream shiny instellen; een nieuwe keuze vervangt de vorige.")}</p>
                  <label className="form-field">
                    <span>{t("Dream shiny")}</span>
                    <input
                      type="text"
                      list={`dream-shiny-options-${adminUser.id}`}
                      autoComplete="off"
                      value={dreamPokemonName}
                      placeholder={t("Kies een Pokémon")}
                      disabled={preferencePokemonLoading || Boolean(preferencePokemonError)}
                      onChange={(event) => setDreamPokemonName(event.target.value)}
                    />
                    <datalist id={`dream-shiny-options-${adminUser.id}`}>
                      {preferencePokemonOptions.map((pokemon) => (
                        <option key={pokemon.pokemonId} value={pokemon.name} />
                      ))}
                    </datalist>
                    {preferencePokemonLoading && <small role="status">{t("Pokémonlijst laden…")}</small>}
                    {preferencePokemonError && (
                      <span className="pokemon-load-error" role="alert">
                        {t("Pokémonlijst laden mislukt: {error}", { error: preferencePokemonError })}
                        <button type="button" onClick={() => setPreferencePokemonReloadKey((key) => key + 1)}>
                          {t("Opnieuw proberen")}
                        </button>
                      </span>
                    )}
                  </label>
                  {preferencesSaveError && <div className="form-message error-message" role="alert">{preferencesSaveError}</div>}
                  {preferencesRefreshError && <div className="form-message error-message" role="alert">{preferencesRefreshError}</div>}
                  {preferencesSaveMessage && <div className="form-message success-message" role="status">{preferencesSaveMessage}</div>}
                  <button className="primary-button generate-button" type="submit" disabled={preferencesSaving || preferencePokemonLoading || Boolean(preferencePokemonError)}>
                    {preferencesSaving ? t("Opslaan…") : t("Voorkeuren opslaan")}
                  </button>
                </form>
              )}
              {requestLoading ? (
                <div className="configuration-notice" role="status">{t("Aanvragen laden…")}</div>
              ) : managedShinies.length ? (
                <div className="review-list">
                  {managedShinies.map((entry) => (
                    <article className="review-card" key={entry.id}>
                      <div className="review-card-heading">
                        <PokemonSprite id={entry.pokemon_id} name={`Shiny ${entry.pokemon}`} loading="lazy" />
                        <div className="review-title">
                          <h2>{entry.pokemon}</h2>
                          <p>{entry.trainer} · {formatDate(entry.date, t.locale)}</p>
                        </div>
                        <div className="review-actions">
                          {adminUser.game_username
                            && entry.trainer?.trim().toLowerCase() === adminUser.game_username.trim().toLowerCase()
                            && (
                              <button
                                type="button"
                                className={ownMemberPreference?.favorite_shiny_id === entry.id ? "favorite-button is-favorite" : "favorite-button"}
                                aria-pressed={ownMemberPreference?.favorite_shiny_id === entry.id}
                                title={t(ownMemberPreference?.favorite_shiny_id === entry.id ? "Favoriet verwijderen" : "Als favoriet instellen")}
                                disabled={preferencesSaving}
                                onClick={() => setFavoriteShiny(entry)}
                              >
                                <Heart size={14} fill={ownMemberPreference?.favorite_shiny_id === entry.id ? "currentColor" : "none"} />
                                {ownMemberPreference?.favorite_shiny_id === entry.id ? t("Favoriet") : t("Favoriet maken")}
                              </button>
                            )}
                          <button type="button" className="secondary-button" onClick={() => {
                            setEditingEntry(entry);
                            editorHeadingRef.current?.scrollIntoView({
                              behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
                              block: "start",
                            });
                          }}>
                            <Pencil size={14} /> {t("Wijzigen")}
                          </button>
                          <button type="button" className="reject-button" onClick={() => deleteShiny(entry)}>
                            <Trash2 size={14} /> {t("Verwijderen")}
                          </button>
                        </div>
                      </div>
                      <div className="review-details">
                        <Detail label={t("ENCOUNTERS")} value={formatEncounterCount(entry.encounters, t.locale)} />
                        <Detail label={t("METHODE")} value={t(entry.method)} />
                        <Detail label={t("LOCATIE")} value={entry.location} />
                        <Detail label={t("NATURE")} value={t(entry.nature)} />
                        <div className="detail iv-detail">
                          <span>{t("IVs · HP / Atk / Def / SpA / SpD / Spe")}</span>
                          <IvValues ivs={entry.ivs} />
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="empty-state"><CircleHelp size={22} /><strong>{t("Nog geen shinies")}</strong><span>{t("Voeg hierboven je eerste shiny toe.")}</span></div>
              )}
            </section>
          )}
          {adminUser.role === "super_admin" && superAdminSection === "submissions" && (
            <>
          <div className="management-section-heading request-section-heading">
            <div>
              <h2>{t("Bestaande aanvragen")}</h2>
              <p>{t("Deze zijn ingestuurd voordat beheerlogin verplicht werd.")}</p>
            </div>
          </div>
          <div className="review-toolbar">
            <label className="select-field">
              <select aria-label={t("Filter inzendingen")} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                <option value="pending">{t("In behandeling ({count})", { count: pendingCount })}</option>
                <option value="approved">{t("Goedgekeurd")}</option>
                <option value="rejected">{t("Afgewezen")}</option>
                <option value="all">{t("Alle inzendingen")}</option>
              </select>
            </label>
            <button type="button" className="secondary-button" onClick={loadRequests} disabled={requestLoading}>
              <RefreshCw size={15} /> {t("Vernieuwen")}
            </button>
          </div>
          {requestLoading ? (
            <div className="configuration-notice" role="status">{t("Aanvragen laden…")}</div>
          ) : visibleRequests.length ? (
            <div className="review-list">
              {visibleRequests.map((request) => (
                <article className="review-card" key={request.id}>
                  <div className="review-card-heading">
                    <PokemonSprite id={request.pokemon_id} name={`Shiny ${request.pokemon}`} loading="lazy" />
                    <div className="review-title">
                      <h2>{request.pokemon}</h2>
                      <p>{request.trainer} · {t("ingediend {date}", { date: formatDate(request.created_at.slice(0, 10), t.locale) })}</p>
                    </div>
                    <span className={`review-status status-${request.status}`}>
                      {t(request.status === "pending" ? "In behandeling" : request.status === "approved" ? "Goedgekeurd" : "Afgewezen")}
                    </span>
                  </div>
                  <div className="review-details">
                    <Detail label={t("ENCOUNTERS")} value={formatEncounterCount(request.encounters, t.locale)} />
                    <Detail label={t("METHODE")} value={t(request.method)} />
                    <Detail label={t("LOCATIE")} value={request.location} />
                    <Detail label={t("DATUM")} value={formatDate(request.date, t.locale)} />
                    <Detail label={t("NATURE")} value={t(request.nature)} />
                    <div className="detail iv-detail">
                      <span>{t("IVs · HP / Atk / Def / SpA / SpD / Spe")}</span>
                      <IvValues ivs={request.ivs} />
                    </div>
                  </div>
                  {(request.status === "pending"
                    || adminUser.role === "super_admin"
                    || request.owner_id === adminUser.id) && (
                    <div className="review-actions">
                      {request.status === "pending" && (
                        <>
                          <button
                            type="button"
                            className="approve-button"
                            disabled={reviewingId === request.id}
                            onClick={() => reviewRequest(request, "approved")}
                          >
                            <Check size={15} /> {t("Goedkeuren")}
                          </button>
                          <button
                            type="button"
                            className="reject-button"
                            disabled={reviewingId === request.id}
                            onClick={() => reviewRequest(request, "rejected")}
                          >
                            <X size={15} /> {t("Afwijzen")}
                          </button>
                        </>
                      )}
                      {(adminUser.role === "super_admin" || request.owner_id === adminUser.id) && (
                        <button type="button" className="reject-button" onClick={() => deleteShiny(request)}>
                          <Trash2 size={14} /> {t("Verwijderen")}
                        </button>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-state"><CircleHelp size={22} /><strong>{t("Geen inzendingen")}</strong><span>{t("Er staan geen aanvragen in deze categorie.")}</span></div>
          )}
            </>
          )}
        </>
      )}
    </section>
  );
}

export default App;
