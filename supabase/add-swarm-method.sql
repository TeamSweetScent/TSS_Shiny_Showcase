alter table public.shiny_submissions
  drop constraint if exists shiny_submissions_method_check,
  add constraint shiny_submissions_method_check
    check (method in ('5× horde', '3× horde', 'Single encounter', 'Swarm', 'Egg', 'Fossil', 'Fishing', 'Other'));
