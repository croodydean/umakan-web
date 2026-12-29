// Where the UMakan web pages (vendor console and UMakan Ops) find the backend.
//
// By default they use the hosted project (UMakan New, Singapore). To use the local Supabase
// started with `npx supabase@latest start` instead, open any page once with ?local at the end
// of the address (e.g. vendor.html?local); open one with ?hosted to switch back. The choice is
// remembered in this browser.
//
// The publishable keys are meant to be public: what each person can see and do is decided by
// the database's access rules, not by hiding these keys.
(() => {
  const BACKENDS = {
    hosted: {
      supabaseUrl: 'https://gxenbprdptadidovyqbe.supabase.co',
      supabaseKey: 'sb_publishable_w-j0qRpHn5pKnmDlETnYJQ_I7kEwKE5',
    },
    local: {
      supabaseUrl: 'http://127.0.0.1:54321',
      supabaseKey: 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH',
    },
  };
  const params = new URLSearchParams(location.search);
  if (params.has('local')) localStorage.setItem('umakan-backend', 'local');
  if (params.has('hosted')) localStorage.removeItem('umakan-backend');
  const which = localStorage.getItem('umakan-backend') === 'local' ? 'local' : 'hosted';
  window.UMAKAN_CONFIG = { ...BACKENDS[which], backend: which };
})();
