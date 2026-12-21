const { configure } = require('@testing-library/react-native');

// findBy*/waitFor give up after 1 s by default. A cold run (always the case
// on CI: no transform cache) can take longer than that to show the home
// screen, so allow 5 s; tests that pass still return as soon as they can.
configure({ asyncUtilTimeout: 5000 });
