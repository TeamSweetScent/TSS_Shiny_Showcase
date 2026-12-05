# Team Sweetscent Shiny Showcase

Een React-showcase voor de shiny-hunting collectie van Team Sweetscent, bedoeld voor GitHub Pages. Alleen ingelogde beheerders kunnen shinies toevoegen of aanvragen beheren.

## Lokaal starten

```bash
npm install
npm run dev
```

Maak een productiebuild met `npm run build`.

## Supabase instellen

De gratis Supabase-laag is voldoende voor deze aanvraagstroom. Gratis projecten kunnen na een week inactiviteit automatisch pauzeren; controleer de actuele limieten en hervat een gepauzeerd project zo nodig in Supabase.

1. Maak een Supabase-project aan. Als de bestaande basis nog niet is aangemaakt, voer eerst [`supabase/schema.sql`](supabase/schema.sql) uit in de Supabase SQL Editor.
2. Voer daarna [`supabase/admin-only-management.sql`](supabase/admin-only-management.sql) uit. Deze upgrade voegt adminrollen, record-eigenaarschap, teamaccount-aanvragen, gefaalde shiny-ontmoetingen en persoonlijke profielvoorkeuren toe, trekt publieke shiny-schrijfrechten in en behoudt bestaande pending-aanvragen. De publieke Teamledenlijst haalt via een beperkte RPC alleen in-game namen van normale admins op; superadmins en accountgegevens worden niet getoond. Teamaccount-aanvragen bevatten ook herkenningsinformatie die alleen admins kunnen bekijken. De wachtwoordresetfunctie krijgt alleen-lezen toegang tot `admin_users` via `service_role`. Voer de nieuwste versie opnieuw uit na een code-update; de migratie is herhaalbaar.
3. Voer [`supabase/shiny-backup.sql`](supabase/shiny-backup.sql) uit in de SQL Editor. Hiermee krijgen superadmins veilige RPC-functies om een JSON-back-up te maken en gegevens atomair terug te zetten. Voer het bestand opnieuw uit na wijzigingen; de functies worden veilig bijgewerkt.
4. Haal de project-URL en de publieke anon/publishable key op uit de projectinstellingen. Zet ze lokaal in `.env.local` (kopieer de namen uit `.env.example`):

   ```dotenv
   VITE_SUPABASE_URL=https://jouw-project.supabase.co
   VITE_SUPABASE_ANON_KEY=jouw-publieke-anon-key
   ```

5. Schakel bij Supabase **Authentication → Providers → Email** accountregistratie in en zet e-mailbevestiging uit. De site maakt accounts aan met de in-game username en een wachtwoord van minimaal 6 tekens; achter de schermen wordt een intern `.invalid`-adres gebruikt omdat Supabase Auth geen native username-login heeft. Resetmails zijn daarom niet bruikbaar. Na het deployen van de Edge Functions kan een superadmin onder **Beheer** wachtwoorden resetten en teamaccounts verwijderen. Bestaande beheerdersaccounts blijven aanmelden met hun huidige e-mailadres.

   Je eerdere admin-account blijft admin na de migratie; maak jouw account superadmin met de SQL Editor:

   ```sql
   update public.admin_users
   set role = 'super_admin'
   where user_id = (select id from auth.users where email = 'jouw-email@voorbeeld.nl');
   ```

   Teamleden vragen zelf een account aan via **Beheer → Account aanvragen**. De superadmin keurt accounts goed in de beheerpagina; goedgekeurde accounts krijgen automatisch de rol `admin` en kunnen alleen eigen shinies beheren. Usernames zijn uniek en bestaan uit 2–32 letters, cijfers, punten, streepjes of underscores.

6. Voeg in GitHub onder **Settings → Secrets and variables → Actions → Variables** de variabelen `SUPABASE_URL` en `SUPABASE_ANON_KEY` toe. De Pages-workflow gebruikt deze bij het bouwen van de site.
7. Deploy de beveiligde wachtwoord-reset- en accountverwijderfuncties met de [Supabase CLI](https://supabase.com/docs/guides/cli). Voer eerst de bijgewerkte [`supabase/admin-only-management.sql`](supabase/admin-only-management.sql) opnieuw uit; die bewaart shinyregistraties als een account wordt verwijderd:

   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase functions deploy reset-member-password
   npx supabase functions deploy delete-team-member
   ```

   Voer eerst `npm install` uit als de projectdependencies nog niet zijn geïnstalleerd. Voer deze opdrachten daarna uit in de VS Code-terminal, niet in de Supabase SQL Editor. Vervang `YOUR_PROJECT_REF` door het deel van je Supabase-URL vóór `.supabase.co`. De functie controleert het Supabase-inlogtoken en de rol `super_admin`; alleen die rol mag wachtwoorden resetten. De geheime Supabase-sleutel blijft server-side en hoeft niet in GitHub of de website te worden gezet.

De anon/publishable key mag in de statische website staan. RLS in `admin-only-management.sql` laat bezoekers goedgekeurde shinies en alleen de benodigde weergavevelden van mislukte ontmoetingen lezen. Een accountaanvraag geeft nog geen shinybeheerrechten: alleen na goedkeuring komt de gebruiker in `admin_users`. Een admin kan alleen eigen records aanmaken en wijzigen als de trainernaam overeenkomt met de in-game naam van het account; alleen een `super_admin` kan oude onbeheerde aanvragen beoordelen of records voor andere teamleden beheren. Zet nooit een Supabase `service_role`-key in de website, GitHub Variables of `.env.local`.

## Beheer

De publieke site toont alleen goedgekeurde shinies en heeft geen shiny-inzendformulier. Teamleden kunnen via **Beheer** een teamaccount aanvragen met hun in-game username, wachtwoord en een kort herkenningsbericht. Alleen de superadmin ziet die informatie en beoordeelt de aanmeldingen. Na goedkeuring logt een lid in met de in-game username en het gekozen wachtwoord. De superadmin kan via **Wachtwoord teamlid resetten** een nieuw wachtwoord instellen; deel dit wachtwoord privé met het lid. De reset wijzigt het bestaande account en verwijdert geen shinygegevens. Onder **Teamleden verwijderen** kan de superadmin een account permanent verwijderen door de in-game username te bevestigen. Profielvoorkeuren en accounttoegang worden verwijderd; bestaande shinyregistraties en de getoonde hunternaam blijven bewaard. Een admin kan eigen shinies toevoegen, wijzigen en verwijderen; nieuwe invoer wordt meteen gepubliceerd. De superadmin kan alle shinies beheren. Oude shiny-aanvragen zijn alleen zichtbaar voor superadmins; na beoordeling worden ze eigendom van de admin die ze behandelt.

Superadmins kunnen onder **Beheer → Shiny-back-up** een JSON-bestand downloaden en later terugzetten. De back-up bevat alle shiny-inzendingen en statussen, mislukte ontmoetingen en profielvoorkeuren, maar geen accountgegevens of wachtwoorden. Terugzetten vervangt deze gegevens volledig; bevestig dit door `HERSTEL` te typen. Bewaar het bestand buiten de repository en voer [`supabase/shiny-backup.sql`](supabase/shiny-backup.sql) eerst uit in de Supabase SQL Editor.

Bij een nieuwe registratie kies je **Gevangen** of **Gefaald**; **Gevangen** is standaard geselecteerd. Een gewone admin wordt automatisch als hunter gebruikt; alleen de superadmin kiest een teamlid uit de goedgekeurde accountlijst. Oude adminaccounts zonder `game_username` moeten eerst een in-game username krijgen in `admin_users`. Gevangen shinies gebruiken de volledige invoer. Als encounters leeg blijven, wordt die waarde als `Unknown` getoond; een lege catch location wordt opgeslagen als `Unknown`. Een gefaalde ontmoeting vraagt alleen om Pokémon en hunter; de datum is optioneel. Die soort verschijnt oranje in de regionale Shiny Pokédex, behalve wanneer ze ook gevangen is, en telt niet mee bij de collectie of teamtotalen.

Een ingelogd teamlid kan onder **Beheer → Mijn shinies** een eigen shiny als favoriet instellen en één Dream shiny uit de Pokémonlijst kiezen. Een nieuwe Dream shiny vervangt de vorige. De voorkeuren worden per account in Supabase opgeslagen en zijn publiek zichtbaar op het profiel.

Omdat accountaanvragen openbaar zijn, kunnen ongewenste aanvragen worden ingestuurd. Ze geven geen toegang totdat jij ze goedkeurt. Stel CAPTCHA in bij Supabase Auth als je spam ziet.

Pokémonnamen en nationale Pokédex-nummers worden gekozen uit de Gen I–V-lijst van PokéAPI. Nature, encountersoort, locatie, encounters en alle zes IV's zijn onderdeel van de shiny-invoer.

Shiny idle-animaties gebruiken Generation V Black/White-GIFs uit de PokéAPI sprite-repository. Als een GIF ontbreekt, gebruikt de site de statische shiny-PNG. Animatie wordt automatisch uitgezet wanneer de bezoeker `prefers-reduced-motion` heeft ingeschakeld.

## GitHub Pages publiceren

De workflow in `.github/workflows/deploy.yml` bouwt en publiceert de site wanneer er naar `main` wordt gepusht. Zet in de repository-instellingen onder **Pages** de source op **GitHub Actions**. Configureer ook de twee GitHub Actions-variabelen hierboven; zonder deze variabelen is Supabase niet beschikbaar.
