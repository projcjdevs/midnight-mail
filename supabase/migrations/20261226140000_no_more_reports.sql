-- Run this after the new site is up: the one before it still hides letters with hide_letter(). Reporting is gone, and what was reported goes with it.
drop function public.hide_letter(uuid, uuid, text);
drop table public.reports;
