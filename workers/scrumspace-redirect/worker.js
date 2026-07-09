// Interim brand redirect: scrumspace.app -> sneat.team (301).
// Context: sneat.team was reversed to the team-rituals suite on 2026-07-09
// (backstage spec/ideas/seeds/sneat-team-vs-sportius.md); the old Firebase-hosted
// ScrumSpace app this domain used to serve is superseded. Remove this worker
// (and its routes on zone 1b729c2e14273931ddfdeee1e734d095) when the revived
// Sprints & Retros product ships at scrumspace.app.
export default {
  fetch(request) {
    const url = new URL(request.url);
    return Response.redirect(`https://sneat.team${url.pathname}${url.search}`, 301);
  },
};
