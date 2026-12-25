const { CodeGenerator, withMainActivity } = require('expo/config-plugins');

/**
 * Android closes apps in the background, and hands them their first link again
 * when the player comes back from the icon or the list of recent apps. That is
 * not a new tap: the link gets an `again` mark, read in `src/online/invite.ts`.
 */
module.exports = (config) =>
  withMainActivity(config, (mod) => {
    mod.modResults.contents = CodeGenerator.mergeContents({
      src: mod.modResults.contents,
      tag: 'links-opened-once',
      anchor: /super\.onCreate\(/,
      offset: 0,
      comment: '//',
      newSrc: `    val fromRecents = intent.flags and android.content.Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0
    if (savedInstanceState != null || fromRecents) {
      intent.data = intent.data?.buildUpon()?.appendQueryParameter("again", "1")?.build()
    }`,
    }).contents;
    return mod;
  });
