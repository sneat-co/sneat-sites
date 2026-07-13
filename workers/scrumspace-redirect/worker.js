// Interim brand redirect: scrumspace.app -> sneat.work/team (301).
// Context: the team-rituals suite (Sprints & Retros revival) is now the Team
// module of Sneat.work; sneat.team itself redirects to sneat.work/team, so this
// worker targets the final destination directly to avoid a redirect chain
// (scrumspace.app -> sneat.team -> sneat.work/team). See sneat-specs
// spec/decisions/0005-sneat-work-hosting-and-team-merge.md. Remove this worker
// (and its routes on zone 1b729c2e14273931ddfdeee1e734d095) when the revived
// Sprints & Retros product ships at scrumspace.app.
export default {
  fetch(request) {
    const url = new URL(request.url);
    return Response.redirect(`https://sneat.work/team/${url.search}`, 301);
  },
};
