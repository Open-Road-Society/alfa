/**
 * What changed, per version — the copy behind the menu's "What's new" button.
 *
 * Data rather than JSX so shipping a version's notes is one edit here: add a
 * key for the version, group the lines, done. Keyed by the exact string in
 * app.json's `version` field (what `yarn bump` writes, and what
 * APP_VERSION reads back), so a release with nothing written up simply has no
 * entry and the button doesn't render — better than a panel that opens on a
 * stale list from two versions ago.
 *
 * Written for a member, not for the commit log: what they can now do, in their
 * words. Keep the lines short — this is read standing up, on a phone.
 */

export interface ChangelogGroup {
  /** Section heading — "Events", "Groups". Short enough not to wrap. */
  title: string;
  items: string[];
}

export interface ChangelogEntry {
  /** Month and year, as it reads on the web changelog — "September 2026". */
  date: string;
  groups: ChangelogGroup[];
}

export const CHANGELOG: Record<string, ChangelogEntry> = {
  '2.27': {
    date: 'December 2026',
    groups: [
      {
        title: 'Parts lists',
        items: [
          "Pro: every car has a parts list, from its page or My Parts Lists in the menu.",
          "Each part can have a price and a link — tap View → to open where to buy it.",
          "Tick a part off once it's bought.",
        ],
      },
      {
        title: 'Build sheets',
        items: [
          "Pro: give each car a build sheet — what's been done to it, section by section.",
          "Make and edit it from the car's page or Build Sheets in the menu. Co-owners can too.",
          "Any member can read it, and email it to themselves as a PDF.",
          "Share it with a member or a group. Groups have a new Build Sheets tab.",
        ],
      },
      {
        title: 'Tasks',
        items: [
          "Add your own sections to tasks, parts lists and build sheets.",
          "Ticking a task in the tasks pane gives haptic feedback.",
        ],
      },
      {
        title: 'Look and feel',
        items: [
          "On iOS, the bottom bar is liquid glass.",
          "Slimmer header tabs with lighter type, and a little more room at the page edges.",
          "Bigger faces on car, mod and gallery cards in the feed.",
          "On a post you've liked, the ⋯ to unlike sits ahead of the icons.",
        ],
      },
      {
        title: 'Daily Games',
        items: [
          "Fixed a crash when opening Guess the Car with a large photo.",
        ],
      },
      {
        title: 'Profiles and cars',
        items: [
          "Section tabs only show sections that have something in them.",
          "Pages with fewer than three sections have no tabs.",
        ],
      },
      {
        title: 'Photos',
        items: [
          "Pinch to zoom on journal, mod and gallery cards on car pages.",
          "Pinch to zoom on garage car cards.",
        ],
      },
    ],
  },
  '2.26': {
    date: 'December 2026',
    groups: [
      {
        title: 'Tasks',
        items: [
        ],
      },
    ],
  },
  '2.25': {
    date: 'December 2026',
    groups: [
      {
        title: 'Header',
        items: [
          "The tabs run edge to edge, with no box behind them.",
          "The selected tab has a soft outline.",
          "Tabs show words, not icons. The first tab says Home.",
          "The garage button is a garage door.",
          "The grey fade behind the header only shows once you scroll.",
          "The header hides as you scroll on profiles, cars, makes and models.",
        ],
      },
      {
        title: 'Feed',
        items: [
          "More space between cards.",
          "Post cards have a smaller photo of the poster. The time and ... sit at the top.",
          "Garage cards show the year, make and model under the photo, with the car’s labels beside them.",
          "Daily Games cards show scores in small green or yellow pills.",
          "Hard car games show a 🌶️.",
          "Daily Games cards have a bigger photo and no username.",
          "Routes and photo spots show up even if they’re older than a month.",
        ],
      },
      {
        title: 'Pro',
        items: [
          "The PRO page has a photo at the top.",
          "Pro video cards have no red border and a smaller play button.",
          "The PRO page has its own tabs. The house goes back to the feed.",
          "Pro Home is picked when you open PRO.",
          "Each PRO page has a big title.",
          "Section titles on Pro Home are white, with no icon.",
        ],
      },
      {
        title: 'Profiles',
        items: [
          "The follower buttons are now small icons by the name.",
          "The people icon opens your Followers and Following.",
          "The share icon shares the profile.",
          "A new Info tab comes first. It has the bio, links, map and followers.",
          "The tabs sit under the photo.",
          "Edit profile is gone. The cog on the banner opens Settings.",
          "Section titles are bigger. View all is grey.",
        ],
      },
      {
        title: 'Menu',
        items: [
          "The menu is grouped into cards, like Settings.",
          "Messages, Notices, Alerts and My Events sit together in one card.",
          "Pro members get a Pro section with each Pro page.",
          "The Notices count stops at 10+.",
        ],
      },
      {
        title: 'Car tasks',
        items: [
          "Tasks have a new look.",
          "Finished tasks stay where they are, greyed out.",
          "Use the ... on a section to archive its finished tasks.",
          "The add task window has a new layout.",
        ],
      },
      {
        title: 'Light theme',
        items: [
          "App now supports a light theme, editable in your user settings",
        ],
      },
      {
        title: 'Other',
        items: [
          "The fade behind the bottom bar is only as wide as the bar.",
          "Likes and comments tabs have no icons.",
        ],
      },
      {
        title: 'Bottom bar',
        items: [
          "A new bar at the bottom has PRO, Profile and New.",
        ],
      },
      {
        title: 'Cars',
        items: [
          "Cars can have a banner photo.",
          "The tabs sit under the car’s name. Info comes first.",
          "Likes, comments and followers sit in a row under the car’s labels.",
          "On your car, Tasks, Add and Options sit together under the photos.",
          "The comments window looks like the one on posts.",
        ],
      },
    ],
  },
  '2.24': {
    date: 'December 2026',
    groups: [
      {
        title: 'Appearance',
        items: [
          'There is a light theme.',
          'Choose Dark, Light or System in Settings or on the dashboard.',
          'System follows your phone\'s setting.',
          'The choice is saved to your account, so the website uses it too.',
        ],
      },
      {
        title: 'Groups',
        items: [
          'Group cards show the title under the photo, up to two lines.',
          'Group cards show the member count and location at the bottom of the photo.',
          'Group cards no longer show a description.',
          'My Groups cards use the group photo instead of the banner.',
          'My Groups cards are all the same height.',
          'Discussions and other group items have a comment box.',
        ],
      },
      {
        title: 'Feed',
        items: [
          'Group posts show the group photo at the top and say who posted in which group.',
          'Group posts no longer show a group tag.',
          'The feed settings button is aligned right.',
        ],
      },
      {
        title: 'Likes and comments',
        items: [
          'Tapping a liked heart no longer unlikes. Use the ... button next to it.',
          'More space between the comment icon and its count.',
          'The bookmark count is to the left of its icon.',
        ],
      },
      {
        title: 'Bookmarks',
        items: [
          'Group posts in the feed can be bookmarked.',
          'Bookmarks has Spotted, Listings, Groups and Marketplace Finds tabs when you have bookmarks of those.',
        ],
      },
      {
        title: 'Marketplace finds',
        items: [
          'The View listing button no longer overlaps the text around it.',
        ],
      },
      {
        title: 'Cars',
        items: [
          'Cars with a co-owner show both owners.',
          'Model and generation tiles show the same car count as their pages.',
        ],
      },
      {
        title: 'Menu',
        items: [
          'Added My Groups, My Bookmarks and My Tasks (Pro).',
          'Removed Groups, Photography and Car Tasks.',
          'My Groups lists each group as a row.',
          'Counts are white.',
          'The PRO badge is red.',
        ],
      },
      {
        title: 'Other',
        items: [
          'The notification count is white.',
          'Main tabs have larger icons and lighter labels.',
          'Small tabs and Pro tabs have more space around each tab.',
          'Photo card titles are smaller and lighter.',
          'Slide-up panes scroll to the bottom of the screen.',
        ],
      },
    ],
  },
  '2.23': {
    date: 'December 2026',
    groups: [
      {
        title: 'Marketplace finds',
        items: [
          'Share Craigslist listings into Finds, as well as Facebook Marketplace ones.',
          'A Craigslist find brings every photo, the mileage, VIN and the rest of the listing’s specs.',
          'Tap a find to open it: swipe its photos, read its details and the seller’s description, then View listing to go to it.',
          'Like, comment on and bookmark finds, from the card or from the find itself.',
          'Cards show the finder’s face on the photo, the price in a small pill, and how long ago beside the title.',
          'Finds start on Near me, and remember the place you pick.',
          'New-find notifications follow that filter: at Near me, 200 miles, you won’t hear about a find 400 miles away.',
          'Be notified and Submit sit side by side under the search.',
        ],
      },
      {
        title: 'Comments',
        items: [
          'The box for writing a comment sits at the foot of the Comments tab, however few comments there are.',
          'Comments sit a little closer together, with more room at the sides.',
          '“No comments yet” reads as a placeholder: larger, in italics.',
        ],
      },
      {
        title: 'Search',
        items: [
          'The filter button beside a search has the same edge as the search.',
        ],
      },
    ],
  },
  '2.22': {
    date: 'December 2026',
    groups: [
      {
        title: 'Daily Games',
        items: [
          'A finished game goes on your card in the home feed’s Daily Games row by itself. No more Share button.',
          'Under a finished game, the other two show as rows, marked NEW until you’ve played them.',
          'Once you’ve finished a game, its photo shows clear.',
          'Guess the Car Hard keeps its own timer, so a quick game no longer reads as minutes.',
          'Daily Games cards are as wide as what’s in them, and the row scrolls sideways when they don’t fit.',
          'Tap a card to see each player’s face and name, how they did, and a crown for whoever took it.',
        ],
      },
      {
        title: 'Members',
        items: [
          'A member’s summary opens over a darker backdrop, on a borderless panel a shade lighter than the page.',
          'It opens and closes more smoothly.',
          'Its close button sits just outside the panel’s top-right corner.',
          'Follow and Message are a matched pair of outlined buttons.',
        ],
      },
      {
        title: 'Tablet',
        items: [
          'The Daily Games row lines up with the columns of posts under it.',
          'View Profile sits at the end of the Follow and Message row.',
          'The home feed, groups and cars load with as many placeholder columns as they’ll show.',
        ],
      },
    ],
  },
  '2.1.0': {
    date: 'December 2026',
    groups: [
      {
        title: 'Cars',
        items: [
          'Make and model pages open as their own screens, with the app’s header and no home tabs.',
          'Bookmark a make: tap the bookmark beside its name. Models have the same large bookmark beside theirs.',
          'Taller banners on make and model pages, with a small Brands or Back to [make] button at the top.',
          'Car counts sit in a darker bubble, and the model page’s Suggest an edit lives under the ⋯ beside it.',
          'On a phone, a make’s or model’s cars show just their name and the owner’s photo.',
          'Everything on make and model pages lines up on one margin, filter tabs included.',
          'A model’s tabs drop their counts, so they read cleaner.',
          'A model’s Discussion and Resources have a short + New beside the search.',
        ],
      },
      {
        title: 'Groups',
        items: [
          'Group banners are as tall as a model page’s.',
          'The + Add and ⋯ buttons on a group’s banner are smaller.',
          'On a phone, a group’s cars show just their name and the owner’s photo.',
          'Members show where they’re from, without car and post counts.',
        ],
      },
      {
        title: 'Members',
        items: [
          'Member lists wait until each follow button is ready, instead of switching a moment later.',
        ],
      },
      {
        title: 'Bookmarks',
        items: [
          'Bookmarks slide up from the bottom and fill most of the screen.',
          'Tabs run Cars, Makes/Models, then Posts, each with its count.',
        ],
      },
      {
        title: 'Car Spotting',
        items: [
          'Spots show as a photo grid, each photo in its own shape, with the spotter’s face in the corner.',
          'Tap a photo to open the full post: its photos, likes and comments.',
          'Pinch a photo to zoom in on it.',
        ],
      },
      {
        title: 'Photography',
        items: [
          'The map fills the whole screen, right up behind the header.',
          'My Spots joins Map and List in one switch, so there are no extra tabs.',
          'Search and Near me sit at the top, the same height and shape.',
          'Pinch to zoom the map; the + and − buttons are gone.',
        ],
      },
      {
        title: 'Feed',
        items: [
          'Galleries and mods you add to your own cars show in your feed, cars you co-own included.',
          'The car photo beside a poster’s face is bigger, tucked further in, with a black edge.',
          'A gallery’s card shows who added it, co-owners included, and leaves out its description.',
          'A car card’s comments open in the same panel as a post’s, with Followers, Comments and Likes tabs.',
          'What a post is tagged with sits in one row that scrolls sideways.',
          'A long caption ends its last line with “… more”.',
          'Filter buttons are softer, so the one you picked stands out.',
        ],
      },
      {
        title: 'About',
        items: [
          'The About screen’s photo has rounded corners, and its text is brighter.',
        ],
      },
    ],
  },
  '2.0.2': {
    date: 'December 2026',
    groups: [
      {
        title: 'Home',
        items: [
          'Daily Games cards at the top of the feed fit their contents, with a smaller photo and slimmer result badges.',
          'Photo spots show up in the feed, with a new "Photo spots" switch in your feed settings.',
          'Tabs glide again: the highlight slides to the tab you pick, and the row scrolls so it sits near the start.',
          'Events load in a moment again: Upcoming, the calendar and the map, which starts on where you are. Cards show their shape in grey while they load.',
          'PRO’s tabs have icons: PRO Home, Videos, Games, Finds and Marketplace.',
          'Swiping through a post’s photos, the card eases smoothly between their shapes instead of jumping.',
          'The home feed shows the last month of posts and ends there, so scrolling stays quick.',
          'Photo spots with no photos yet show a map of where they are.',
          'Like and comment on photo spots right from the feed.',
          'Tap View on a photo spot, or its map, to open the Photography tab right on it.',
        ],
      },
      {
        title: 'Daily Games',
        items: [
          'New daily game: Guess the Car Hard 🌶️. Name the make, model, generation and year in 5 guesses.',
          'A year within 2 years of the answer shows yellow, with an arrow pointing earlier or later. Anything you get right stays found.',
          'Generations are listed without their years, so they can’t give the answer away.',
          'It has its own leaderboard, stats and past games, and shows in Played Today.',
          'It sits right after Guess the Car, in its own hot colours.',
          'The game screen: a rounded photo, more room between the guesses and the fields, and refreshed fields.',
          'The Guess button runs the width of the screen, with Hint beside it. Past Games and Leaderboard sit above the photo.',
          'Large puzzle photos now always load.',
        ],
      },
      {
        title: 'PRO',
        items: [
          'Pro videos have a thicker red edge.',
        ],
      },
      {
        title: 'Posting',
        items: [
          'A refreshed new post form, the same in the app and on the web.',
          'The Post, Poll and Listing tabs match the tabs on the home page.',
          'Search for people and cars at the top of each section. Who you’ve tagged lately and the cars in your garage sit under it as photos with names, so you can tag them with a tap.',
          'People and cars you tag show as small pills. Tap one to take it off.',
          'Places you’ve posted from, and where your post goes (Public and your groups), are pills you tap to pick, in two rows you can scroll across.',
        ],
      },
      {
        title: 'Profiles',
        items: [
          'The tabs on a profile stay clear of the header when they pin to the top.',
          'Photo spots on a profile use the new card.',
        ],
      },
      {
        title: 'Groups and model pages',
        items: [
          'Editing a discussion or resource post opens the full form, so you can change its photos, category and the rest.',
          'Discussion and resource posts can have a link.',
        ],
      },
      {
        title: 'Marketplace',
        items: [
          'Get a notification when a new marketplace find is posted. Tap it to see the find, then "View in marketplace" for the rest.',
          'Turn these off any time in notification settings.',
        ],
      },
      {
        title: 'Members',
        items: [
          'Who liked a post: smaller rows with smaller photos, a little further from the tabs.',
          'Unlike a post from your own row’s ⋯ menu in its likes.',
          'Following someone shows a short confirmation at the top of the screen.',
          'If a follow doesn’t go through, you’re told why.',
        ],
      },
      {
        title: 'Forms',
        items: [
          'Text boxes, checkboxes, switches and choices look and work the same across the app.',
          'Return moves to the next field when signing in or signing up, and names and passwords fill in from your phone.',
        ],
      },
      {
        title: 'Fixes',
        items: [
          'Tapping a notification that opens the app now takes you to it.',
        ],
      },
    ],
  },
  '2.0': {
    date: 'December 2026',
    groups: [
      {
        title: 'Home',
        items: [
          'The home tabs are reordered: Feed, PRO, Cars, Members, Events, Groups, Photography and Car Spotting. Picking a tab slides it to the start of the row.',
          'The app remembers which home tab you were on when it reloads.',
          'Featured members and featured cars are larger cards with a Pro badge and car count.',
          'Members are shown as rows with a round follow button and a menu.',
          'The Cars grids are one column, so the cards aren’t squished.',
          'The PRO sub-tab is shown in Pro red.',
          'Daily Games results show how you did: the car game says how many guesses it took, the auction how far off your price was.',
        ],
      },
      {
        title: 'Feed cards',
        items: [
          'A refreshed look for post, car, event and photo cards, the same as on the web.',
          'Posts with several photos can be swiped through.',
          'Likes and comments open in one panel with tabs; likes show each member with a follow button, and the comment box follows the last comment.',
          'Car records show the car’s photo overlapping yours, and the "Post" and "General" badges are no longer shown.',
          'Event cards: badges on the photo, an Attend button, a bookmark, and shorter times like 8–11 am.',
          'Fixed video posts sometimes showing a blank frame instead of a still from the video.',
          'Tagged cars, members and groups under a post: one sits at its own size, two share the row, more scroll sideways.',
        ],
      },
      {
        title: 'Events',
        items: [
          'Filter upcoming events by type with buttons under the heading.',
          'Tapping a calendar day shows its events in two columns, with type filters.',
        ],
      },
      {
        title: 'Cars',
        items: [
          'A car’s preview shows its card, its owners and its description; a shared car shows both owners side by side.',
          'On a car’s page, larger owner photos, with like, comment, bookmark and Share in a row beneath them.',
          'Mods, galleries and journal entries are photo cards, and specs are cleaner tiles.',
          'A car’s name, badges and owners sit under its photos with followers, comments, like and Share.',
          'Specs are sized to fit what they say, Records are one column, and Records can be filtered by type.',
          'Pro videos of a car have their own tab, in Pro red.',
        ],
      },
      {
        title: 'Makes & models',
        items: [
          'Make and model pages use an admin’s chosen banner, with taller banners and filter buttons.',
          'A make’s groups sit below its cars; Brands are sorted A to Z.',
          'A model’s page has a Pro Videos tab when there are Pro videos of it, and its Posts include posts that tag a car of that model.',
          'You’re no longer asked to join groups you’re already in.',
          'A model’s discussions and resources show a photo when there is one, with likes and comments on each, and a search beside "Start a discussion".',
        ],
      },
      {
        title: 'Groups',
        items: [
          'New group tabs, and a Members tab: search members, admins listed first.',
          '"+ Add" and a menu beside the group’s name: Invite, Edit group, Manage members, Message admin and Leave group.',
          'Admins manage members from that menu: search the group, then make someone an admin, remove their admin, or remove them from the group.',
          'Message admin writes to every admin of the group, and Edit group slides up from the bottom.',
          'Your groups at the top of Groups use the same cards as every other group.',
          'Comments on discussions, news and resources now show in the app and on the web, wherever they were left.',
          'Switching between a group’s tabs is quicker, and tabs you’ve opened stay loaded.',
          'Invite lists everyone not already in the group, full screen, each with an Invite button.',
          'Discussions, news and resources show a small photo when there is one, a two-line preview, who posted it, and likes and comments.',
          'Resource categories under the search, and a red card for the Pro Drivers group.',
        ],
      },
      {
        title: 'Profiles',
        items: [
          'A new profile photo with the Pro wheel and member number, Edit profile beside Followers, and new tabs.',
          'Followers and Following list members as rows, each with a menu to message them.',
          'Each section has its count and an Add button in its heading, and the same Load more button.',
          'A Pro member’s profile has a Pro Videos tab, in Pro red.',
          'Activity is a single column of posts with filter buttons and Load more.',
          'Lists and photo spots scroll sideways, or fill the width when there’s only one.',
        ],
      },
      {
        title: 'PRO',
        items: [
          'Finds you submitted have a menu to delete them.',
          'Marketplace listings have a new card: a large green price, the title and what it fits under the photo, and the seller with how long ago it was listed.',
          'Tap a listing to slide its details up from the bottom.',
          'Pro videos have a new card with a Pro red edge and the poster’s photo.',
        ],
      },
      {
        title: 'Look & feel',
        items: [
          'A shared design system with the web: cards, profile photos, buttons, tabs and colours look the same everywhere.',
          'One set of icons everywhere, and your profile photo in the header is larger and no longer cut off.',
          'A member’s menu always offers Message, even if you don’t follow them.',
        ],
      },
    ],
  },
  '1.96': {
    date: 'December 2026',
    groups: [
      {
        title: 'PRO',
        items: [
          'Free PRO for everyone for the month of December.',
          'Pro video previews no longer show in the video feed.',
          'Uploading a Pro video notifies your followers.',
        ],
      },
      {
        title: 'Improvements',
        items: [
          'Car cards in a member’s preview are shaped to match each car’s photo.',
          'Group cards on the Groups page keep the shape of their pictures.',
          'Visual and layout improvements to comments.',
        ],
      },
    ],
  },
  '1.95': {
    date: 'December 2026',
    groups: [
      {
        title: 'Messages',
        items: [
          'A cleaner look for the inbox and the chat.',
          'Tapping the person you’re messaging closes the chat and goes to their profile.',
          'Links in a chat can be tapped.',
          'A menu in the chat’s header to delete the conversation.',
        ],
      },
      {
        title: 'Garage',
        items: [
          'A better icon for the to-do button on a garage car card.',
          'Opening a car’s tasks from the header’s quick garage keeps the garage open behind them.',
          'Save & add another, for adding several car tasks in a row.',
          'Trying to fix tapping Save on a car task only closing the keyboard — it now saves in one tap.',
          'Maintenance and restoration posts say which car the work was done to, with the car’s photo beside yours.',
          'Your matching cars are associated with the groups you’re in.',
        ],
      },
      {
        title: 'PRO',
        items: [
          'Marketplace Finds: any member can submit a find, each one credits who found it, and listings are checked every couple of days and removed once they’ve sold.',
          'Search and location filtering for Marketplace Finds.',
        ],
      },
      {
        title: 'Improvements',
        items: [
          'A button in the menu to submit bugs and feature requests.',
        ],
      },
    ],
  },
  '1.94': {
    date: 'November 2026',
    groups: [
      {
        title: 'PRO',
        items: [
          'Pro videos can be tagged with members, cars and events, and show up on their pages — locked, with a way to sign up, if you’re not Pro.',
          'Fully redesigned Daily Games: new game and results screens, Past Games, and leaderboards.',
        ],
      },
      {
        title: 'Improvements',
        items: [
          'Photos in comments show at their natural shape.',
          'The profile photos of who liked a comment, beside its likes.',
        ],
      },
    ],
  },
  '1.93': {
    date: 'November 2026',
    groups: [
      {
        title: 'Improvements',
        items: [
          'Non-Pro members can play the Daily Games for the month of December.',
          'Notifications when someone you follow posts a Pro video.',
          'The Pro Drivers group is shown in red where a post is tagged with it.',
        ],
      },
      {
        title: 'Fixes',
        items: [
          'Fixed getting push notifications for an account you used to be signed in to.',
          'Fixed the video message banner not showing when the app first opened.',
          'Trying to fix the comment count on a garage car card not updating after you commented.',
        ],
      },
    ],
  },
  '1.92': {
    date: 'November 2026',
    groups: [
      {
        title: 'Improvements',
        items: [
          'More fluid header tab animation.',
          'A Follow button beside "View Car" in the car summary.',
        ],
      },
      {
        title: 'Fixes',
        items: [
          'Further addressing an issue where home feed cards wouldn\'t show the first image.',
          'Fixed the crash when tapping a notification that someone you follow added a car to their garage.',
          'Fixed the Daily Games modal on the Home screen staying open when you went to play the game.',
          'Trying to fix an issue where tapping a header tab would sometimes freeze the app.',
        ],
      },
    ],
  },
  '1.91': {
    date: 'November 2026',
    groups: [
      {
        title: 'PRO',
        items: [
          'Show watched count on the PRO videos.',
          'Adding a Finds section to the PRO area, with Sam\'s marketplace listings.',
          'Updating the game leaderboards, history, etc.',
          'Add you to the played games header if you participated.',
          'Daily push notifications for new PRO games.',
        ],
      },
      {
        title: 'Fixes',
        items: [
          'Fixing an issue with setting the co-owner of a car.',
          'Fixing an issue where the first images wouldn\'t be visible in the cards.',
          'Fixing an issue where the video message in the header would play without being activated.',
        ],
      },
    ],
  },
  '1.90': {
    date: 'November 2026',
    groups: [
      {
        title: 'PRO',
        items: [
          'A new PRO section for Pro members, with its own Home screen: the latest from the Pro group, today\'s daily games, and Pro members\' newest cars and posts.',
          'PRO Videos: higher-quality, long-form videos from Pro members.',
          'Two daily games on the PRO screen: guess the car, and guess the auction price.',
          'The marketplace has moved into the PRO section.',
          'Basic members can no longer request to join the Pro Drivers group.',
        ],
      },
      {
        title: 'Home feed',
        items: [
          'Fine-tune what shows up in your home feed.',
          'Smarter suggested members and cars, based on what you\'ve liked and commented on.',
          'Members and cars you already follow no longer show up in the suggestions.',
        ],
      },
      {
        title: 'Posts & comments',
        items: [
          'UX and UI improvements to creating a post.',
          'Set your own post types and categories.',
          'Improvements to the poll cards.',
          'Tapping a post\'s location now shows a map and recent posts from that place.',
          'The keyboard closes when you send a comment.',
          'Working on an issue where the text cursor jumped around while typing.',
        ],
      },
      {
        title: 'Garage',
        items: [
          'Set your own garage car types and categories.',
          'UI improvements to the Your Garage pane.',
        ],
      },
      {
        title: 'Search & filters',
        items: [
          'Regions are gone in favour of states — search and filter results by state.',
          'Choosing "Near me" as a filter now uses your current location.',
          'When a filter finds nothing, you\'ll see that it found nothing, with all results listed beneath.',
          'Searching for members now matches their first and last names too.',
          'Searching garage cars and members scrolls you to the results.',
        ],
      },
      {
        title: 'Members & notifications',
        items: [
          'Tap a member\'s photo on their profile to open it full size.',
          'Fixed an issue where you weren\'t notified when someone you follow posted.',
        ],
      },
      {
        title: 'Groups & events',
        items: [
          'UX updates to the group creation form.',
          'Fixed the event map, with a better layout and bug fixes.',
        ],
      },
    ],
  },
  '1.89': {
    date: 'November 2026',
    groups: [
      {
        title: 'Signing up',
        items: [
          'Restyled the steps of the registration form.',
          'New members are asked to add a car to their garage before registration is done.',
          'Fixed an issue where backing out at the email verification step let you skip verifying by logging in again.',
          'Usernames can now be longer.',
        ],
      },
      {
        title: 'Dashboard & membership',
        items: [
          'Dashboard & Settings now opens as a full-screen pane.',
          'Fixed the usage panel on the dashboard.',
          'Monthly limits now reset on the 1st of each month.',
          'Members without Pro can now create 1 driving route.',
        ],
      },
      {
        title: 'Cars',
        items: [
          'A better layout and autocomplete for the year, make and model picker.',
        ],
      },
      {
        title: 'Account',
        items: [
          'Deleting your account now takes you straight back to the login screen.',
        ],
      },
    ],
  },
  '1.88': {
    date: 'November 2026',
    groups: [
      {
        title: 'Look & feel',
        items: [
          'Made the header larger, with more breathing room.',
          'Restyled the tabs — their colour, size and position.',
          'Added sub-tabs to each main section — Events, Groups and more.',
          'Added haptics when you tap tabs and menus.',
          'Cleaned up and restyled the menu.',
          'Photos now load smaller and faster.',
          'You\'ll see a notice when a newer version of the app is available.',
        ],
      },
      {
        title: 'Posts & comments',
        items: [
          'Improved the comments window.',
          'Improved the location window.',
          'Cleaned up how gallery posts look in the home feed.',
          'Posts without photos now show likes, comments and bookmarks.',
          'Links in posts now show as buttons.',
        ],
      },
      {
        title: 'Cars',
        items: [
          'Bookmark cars straight from the home feed.',
          'Fewer tabs on a car\'s window when you open it from the home feed.',
        ],
      },
      {
        title: 'Profiles',
        items: [
          'Add your website and social links to your profile.',
          'Fixed a crash when messaging someone from their profile.',
        ],
      },
      {
        title: 'Events',
        items: [
          'Redesigned the Events page with a scrolling grid of upcoming events.',
          'Improved the event and rally detail panes.',
          'Improved the window that opens when you tap a tagged event.',
          'Choose which car you\'re bringing when you attend an event.',
          'Get notified when people you follow are going to an event.',
          'Added thousands of events.',
        ],
      },
      {
        title: 'Groups',
        items: [
          'Cleaned up the group pages.',
          'The group window is easier to read, and shows its members more clearly.',
          'Search every section of a group.',
          'Fixed an issue that stopped group discussions from being created.',
        ],
      },
    ],
  },
  '1.87': {
    date: 'November 2026',
    groups: [
      {
        title: 'Cars & garage',
        items: [
          'Added a share button to the car detail screen.',
        ],
      },
      {
        title: 'Comments',
        items: [
          'Updated the reply UI to make replying to a comment easier.',
          'The comment window now stays open after you post a comment or a reply.',
        ],
      },
      {
        title: 'Posts',
        items: [
          'Moved the location autocomplete list so it\'s not hidden by the keyboard.',
          'Updated the style of the progress widget that shows while your post is processing.',
        ],
      },
    ],
  },
  '1.86': {
    date: 'October 2026',
    groups: [
      {
        title: 'Look & feel',
        items: [
          'Fully redesigned the menu.',
          'Fully redesigned the account dashboard and settings.',
        ],
      },
    ],
  },
  '1.85': {
    date: 'October 2026',
    groups: [
      {
        title: 'Events',
        items: [
          'Restored the Create New Event button on the events screen.',
          'Basic members can now create 1 event, and Pro members can create unlimited events.',
          'Updated the styles of the events calendar.',
          'Removed the image placeholders on events with no images.',
        ],
      },
      {
        title: 'Cars & garage',
        items: [
          'Followers of your car are notified when you add a journal entry for it.',
        ],
      },
      {
        title: 'Look & feel',
        items: [
          'Updated the styles of the shop cards.',
          'Fixed the styles of the posts feed on member profiles.',
        ],
      },
      {
        title: 'Fixes',
        items: [
          'Fixed a redrawing problem in the all cars section that was making the screen render slowly.',
          'Fixed an issue where garage car cards weren\'t getting likes and comments.',
          'Fixed a few issues with tagging members in the body of a post.',
        ],
      },
    ],
  },
  '1.82': {
    date: 'October 2026',
    groups: [
      {
        title: 'Cars & garage',
        items: [
          'Added journal entries to cars: notes, history and memories from the owner, with a title, words and photos.',
        ],
      },
      {
        title: 'Fixes',
        items: [
          'Performance improvements to reduce the chances of the app crashing.',
          'Fixed an issue where the calendar wrapped poorly when the OS text size was increased.',
        ],
      },
    ],
  },
  '1.81': {
    date: 'October 2026',
    groups: [
      {
        title: 'Look & feel',
        items: [
          'Updated the UI of the header for better readability.',
          'Updates to the styles of the cards, tabs and more, to make things cleaner and more consistent.',
          'Updated the style and functionality of tabs.',
        ],
      },
      {
        title: 'Cars & garage',
        items: [
          'Updated the garage modal that opens from the header.',
          'Updated the layout and functionality of the garage car cards.',
          'Bookmark cars, for quick access to your favorite members\' cars.',
          'UI and layout updates to the car detail screen.',
          'Cars in a member\'s garage show a preview first, before taking you to the car.',
          'Tapping a car\'s owner shows a preview of them first.',
          'Cleaned up the Add Mod screen.',
        ],
      },
      {
        title: 'Tasks',
        items: [
          'UI, layout and visual updates to the car tasks screen.',
          'An easy way to manage your car tasks from the main menu.',
        ],
      },
      {
        title: 'Posting & the feed',
        items: [
          'Posts now have one text box to describe them, in place of a separate title and description.',
          '@ a member in your post\'s text to tag them.',
          'Mod and garage cards on the home feed show more stats.',
        ],
      },
      {
        title: 'Profiles & groups',
        items: [
          'Visual and content updates to the profile screen.',
          'Updated the look of the group pages.',
        ],
      },
      {
        title: 'Fixes',
        items: [
          'Working on fixes for a few crashes: voting on a poll, adding a price to a listing, and tapping a member in a group\'s members list.',
          'Many other small UI fixes and updates.',
        ],
      },
    ],
  },
  '1.75': {
    date: 'October 2026',
    groups: [
      {
        title: 'Posting',
        items: [
          "Tap Post and you're straight back to the feed — a bar at the top shows your post uploading.",
          "If a post doesn't go up, tap the bar to try again or reopen it to edit.",
          'Taking a photo now closes the camera for you, and its close button sits clear of the status bar.',
        ],
      },
      {
        title: 'Feed',
        items: [
          'Photos show in full at their own shape, the card easing between shapes as you swipe.',
          "Tidier spacing around a post's location, tags, and the like and comment buttons.",
        ],
      },
      {
        title: 'Your profile',
        items: [
          "Signed up with Apple or Google? Swap your temporary username for one you choose — we'll check it's free as you type.",
          'Add a profile photo and your zip code from the same card, each saving as you go.',
          "A zip code is needed to find what's near you; the photo and username can wait.",
        ],
      },
      {
        title: 'Everything else',
        items: [
          'Editing a group resource or discussion no longer jumps around as you type.',
          "On Android, a post's Save Changes button sits at the end of the form, clear of the navigation bar.",
        ],
      },
    ],
  },
  '1.74': {
    date: 'October 2026',
    groups: [
      {
        title: 'Notifications',
        items: [
          'Swipe a notification to the right to archive it in one go.',
          'Archive all your notifications at once with the new button at the top.',
          'Notifications are now kept for 30 days.',
        ],
      },
      {
        title: 'Search',
        items: [
          'Cleaner search results: each one shows as its own card, like cars, events and groups.',
        ],
      },
      {
        title: 'Posts',
        items: [
          "See who's tagged in a post: their photos sit by a tag icon on the card, just above the likes.",
        ],
      },
      {
        title: 'Everything else',
        items: [
          'Multi-step forms, like adding a car or a listing, show your progress on a new tachometer.',
          'The text box now grows as you type longer comments and messages.',
          'Offensive images are now filtered out.',
        ],
      },
    ],
  },
  '1.73': {
    date: 'October 2026',
    groups: [
      {
        title: 'Events',
        items: [
          "Filter a calendar day's events by category with the new tabs at the top.",
          'Event lists for a day now show the city and state beside the time.',
          'A cleaner layout for event rows.',
          'Pick how far ahead the events map looks, from the next 7 days to the next 6 months.',
          "Mark yourself interested right from an event's card in a calendar day.",
          "Events you're interested in now show in the app menu.",
          'Tap an event card to expand it in place, rather than opening a separate panel.',
          'A tidier layout for event details.',
          "Tap an event's location to open it in your maps app.",
        ],
      },
      {
        title: 'Auctions',
        items: [
          'A new banner shows when an ORS Sponsored auction is live.',
          'Past auctions now show on the concierge screen.',
        ],
      },
      {
        title: 'Everything else',
        items: [
          "Member previews are improved, and their banner keeps more of the photo's shape.",
          "The View Profile button no longer jumps around while a member's preview loads.",
          'Small UI fixes.',
        ],
      },
    ],
  },
  '1.72': {
    date: 'October 2026',
    groups: [
      {
        title: 'Posts',
        items: [
          'Add a location to a post, and tap it to see every post made there.',
          'A new map view of all the posts pinned to a location.',
          "Tap a post's description in the feed to read the rest, or use the \"more\" link.",
        ],
      },
      {
        title: 'Everything else',
        items: [
          'Cars in a member\'s garage now line up at the same size on their profile.',
          "Tall photos on a car's page are no longer cropped as much.",
          'Small UI fixes.',
        ],
      },
    ],
  },
  '1.71': {
    date: 'October 2026',
    groups: [
      {
        title: 'Posts and comments',
        items: [
          'A cleaner panel when you open a post from a notification.',
          'Better styling for poll results.',
          'Adding a comment now scrolls down to it.',
        ],
      },
      {
        title: 'Groups',
        items: [
          'A clearer layout for discussion and resource panels.',
          'Changed your mind about a group invite you declined? You can change it in your dashboard settings.',
          'Switching tabs on a group\'s page leaves you in a better spot.',
        ],
      },
      {
        title: 'Marketplace',
        items: [
          'Browse by category with the new tabs at the top of the marketplace.',
          'Edit, delete or mark your listing as sold right from its panel.',
          'A refreshed search and filter bar.',
        ],
      },
      {
        title: 'Cars',
        items: [
          'Make pages now have the same photo header as model pages.',
          'Tapping a model tab on a make page takes you straight to its cars.',
          'Switching tabs on a model page leaves you in a better spot.',
          'Filter by model in the "Other [make]" panel on a car\'s page.',
        ],
      },
      {
        title: 'Events',
        items: [
          'A better panel for calendar days with several events.',
          'Search and filters on the events map. Several events at the same place show as cards you can swipe through.',
        ],
      },
      {
        title: 'Everything else',
        items: [
          'Small layout and style updates to profile pages.',
          'The ORS Guessing Game panel only shows the games each member played.',
          'Smoother resizing in photo galleries.',
        ],
      },
    ],
  },
  '1.70': {
    date: 'October 2026',
    groups: [
      {
        title: 'Creating posts',
        items: [
          'Cleaner styling and layout on the create form for posts, polls and listings.',
          'Suggestions when tagging members, cars and events now show above the field, so the keyboard doesn\'t cover them.',
        ],
      },
      {
        title: 'Cars',
        items: [
          'Set the generation of your car, when its model has more than one.',
          'If one of your garage cars can now have a generation set, you\'ll get a notice. Edit the car to choose it.',
          'Fixed only some models showing after choosing a car\'s make.',
          'A better layout for brand and model pages.',
        ],
      },
      {
        title: 'Marketplace',
        items: [
          'Pick a car from your garage when making a listing to fill in its make and model.',
          'An improved layout for a listing\'s detail view.',
          'A better layout for managing your listings.',
        ],
      },
      {
        title: 'Home feed',
        items: [
          'Tidier ORS Guessing Game cards at the top of the feed.',
          'Small updates to the suggested members and cars.',
          'Likes are more reliable, and keep their count as you scroll.',
        ],
      },
      {
        title: 'Everything else',
        items: [
          'Your groups are sorted by the ones you\'ve used most recently.',
          'Fixed likes on photography pins not saving.',
          'A cleaner bookmarks panel, and a check before removing a bookmark.',
          'Updated limits for basic and Pro memberships.',
          'Added a profanity filter for all text inputs.',
        ],
      },
    ],
  },
  '1.69': {
    date: 'October 2026',
    groups: [
      {
        title: 'Cars',
        items: [
          'A full refresh of the rows and pop-up panels on a car\'s page.',
          'New carousels on a car\'s page for mods, records and galleries, each with a "View all" panel.',
          'Car type badges have moved on a car\'s page.',
          'Comments on garage cars now open in a pop-up panel when you tap the comments bubble, instead of sitting at the bottom of the screen.',
          'Fixed swiping and pinch-to-zoom in car galleries.',
          'Fixed the tint colour on car brand cards.',
        ],
      },
      {
        title: 'Search',
        items: [
          'A cleaner filter for searching members, cars, events, marketplace, photography and groups.',
          'A new distance slider in the filter to set how far out to search.',
        ],
      },
      {
        title: 'Look and feel',
        items: [
          'A refreshed member profile summary pop-up.',
          'Feed galleries now adjust to each photo\'s shape as you swipe.',
        ],
      },
    ],
  },
  '1.68': {
    date: 'October 2026',
    groups: [
      {
        title: 'Guessing Game',
        items: [
          'Every difficulty level of the guessing game now goes on a single share card.',
          'A new carousel at the top of the home feed shows game results, replacing the result cards in the feed.',
        ],
      },
      {
        title: 'Cars',
        items: [
          'New offroad and overlanding car categories.',
          'A cleaned-up make and model list.',
          'Rows on a car\'s page now open in a pop-up panel instead of sliding up from the bottom.',
          'On your own car, those panels have a button to add something new: a record, a mod or a gallery.',
          'On your own car\'s page, an easy button to update its main photo.',
        ],
      },
      {
        title: 'Groups',
        items: [
          'Working on a fix for group resources that wouldn\'t save, and clearer saving, loading and error states in the resource and discussion forms.',
          'Posting a resource or discussion in a group can now also post it to the make and model page for that group.',
          'Posting a resource or discussion on a model page can now also post it to a group you\'re in that\'s about that model.',
        ],
      },
      {
        title: 'Look and feel',
        items: [
          'An updated Pro theme colour.',
          'Restyled tabs in the header and on group pages.',
          'Smoother, faster pop-up panels.',
          'Fixed swiping through photo galleries.',
        ],
      },
    ],
  },
  '1.65': {
    date: 'October 2026',
    groups: [
      {
        title: 'Speed',
        items: [
          'Major speed improvements throughout the app: screens, panels and the menu all open faster.',
          'Server performance improvements.',
        ],
      },
      {
        title: 'Marketplace',
        items: [
          'A dynamic grid layout for listings.',
          'Shows all listings when there are none near you.',
        ],
      },
      {
        title: 'Routes',
        items: [
          'Add a photo to a route.',
          'Improvements to the route card in the feed.',
        ],
      },
      {
        title: 'Car Spotter',
        items: [
          'Further improvements to the Car Spotter share card.',
        ],
      },
      {
        title: 'Photography',
        items: [
          'Fixed the zoom buttons on the photography map not responding.',
        ],
      },
      {
        title: 'Rallys',
        items: [
          'Fixed the UI on the ORS Rallys screen.',
        ],
      },
      {
        title: 'Articles',
        items: [
          'Visual updates and fixes to the Articles screen.',
        ],
      },
      {
        title: 'Notifications',
        items: [
          'Fixed notifications being cut off.',
          'Fixed every unread notification being cleared when the panel opened. Now only the one you tap is marked read.',
        ],
      },
    ],
  },
  '1.64': {
    date: 'October 2026',
    groups: [
      {
        title: 'Home feed',
        items: [
          'A new look for tagged groups, cars and events on feed cards.',
          'Swapped the comment and bookmark icons on feed cards.',
          'A follow button on the car cards in the feed.',
          'Better styling for shared Car Spotter results.',
          'Better styling for poll results on posts with a poll.',
        ],
      },
      {
        title: 'Posting',
        items: [
          'Creating a post starts with the camera, then you choose what it becomes: a post, a poll, or a marketplace listing.',
          'A cleaner marketplace listing form.',
          'Improvements to tagging people, cars and events, with pictures in the suggestions.',
          'Photos and videos are prepared on your phone as you pick them — faster previews and faster posting.',
        ],
      },
      {
        title: 'Comments',
        items: [
          'A cleaner comments panel.',
          'Like individual comments.',
          'Photo galleries in comments are now a carousel.',
        ],
      },
      {
        title: 'Groups',
        items: [
          'Reorganized and improved the group pages.',
          'ORS Rallys can be associated with groups.',
          'Fixed the post-to-group form not being visible.',
          'Fixed the group post form sliding out of view when the keyboard opened.',
        ],
      },
      {
        title: 'Shop & Concierge',
        items: [
          'Products open in the app, with checkout built in.',
          'Concierge services in the menu, with a page of what we offer.',
        ],
      },
      {
        title: 'Notifications',
        items: [
          'A faster notifications panel.',
          'Unread notifications on their own tab, with the ones you have read under Archived.',
        ],
      },
      {
        title: 'General',
        items: [
          'Small UI fixes and updates throughout.',
        ],
      },
    ],
  },
  '1.61': {
    date: 'September 2026',
    groups: [
      {
        title: 'Home',
        items: [
          'Added Cars and Members as home tab options.',
        ],
      },
      {
        title: 'Cars',
        items: [
          'Updated the styles of the car cards on the car, make and model pages.',
          'Rearranged the layout of the Cars screen.',
          'Added an Add Car button to the header of the Cars screen.',
          'A cleaner featured cars section.',
          'Makes and models that match cars in your garage are filtered to the top.',
        ],
      },
      {
        title: 'Makes & Models',
        items: [
          'A richer layout for make and model pages.',
          'Request a description for a model — an admin approves or declines it.',
          'Added a Groups tab to model pages.',
        ],
      },
      {
        title: 'Members',
        items: [
          'A cleaner featured members section.',
        ],
      },
      {
        title: 'Groups',
        items: [
          'Groups can be associated with multiple makes and models.',
        ],
      },
    ],
  },
  '1.60': {
    date: 'September 2026',
    groups: [
      {
        title: 'Getting Around',
        items: [
          'Updated the footer navigation to clean things up and remove duplicate items.',
          'Added a tab bar to the home view to easily move between the main sections.',
          'Re-organized the layout of the buttons in the footer of the menu.',
          'The logo button in the header now takes you to the feed tab.',
        ],
      },
      {
        title: 'Home Feed',
        items: [
          'Restyled the post cards on the home page.',
          'Updated the styles of the car and mod cards on the home page.',
          'Added the ability to bookmark posts.',
        ],
      },
      {
        title: 'Posting',
        items: [
          'Restyled the post creation forms.',
        ],
      },
      {
        title: 'Photography',
        items: [
          'Updated the layout and functionality of the photography section.',
          'Added nearby places when you drop a custom photography pin.',
        ],
      },
      {
        title: 'Marketplace',
        items: [
          'Restyled the marketplace listings.',
          'Better styling for the marketplace listing detail window.',
        ],
      },
      {
        title: 'Groups',
        items: [
          'Updated the style of group cards.',
        ],
      },
      {
        title: 'Events',
        items: [
          'Cleaned up the upcoming events cards.',
          'Capped the event dots on a calendar day at three, with a count for the rest.',
          'Small updates to the layout of the events screen.',
        ],
      },
      {
        title: 'Videos',
        items: [
          'Added a feed of ORS videos to the menu.',
        ],
      },
      {
        title: 'Look & Feel',
        items: [
          'Better search and filtering for content across the app.',
          'Updated the app\'s font.',
          'Small color fixes on the main screens.',
        ],
      },
    ],
  },
  '1.51': {
    date: 'September 2026',
    groups: [
      {
        title: 'Fixes',
        items: [
          'Fixed an issue where you couldn\'t select a make or model in the car creation screen.',
          'Fixed an issue where notification settings would drift.',
          'Improved the reliability of video uploading.',
        ],
      },
    ],
  },
  '1.50': {
    date: 'September 2026',
    groups: [
      {
        title: 'Profiles',
        items: [
          'A cleaner layout on profiles, with a darker look throughout.',
          'Profiles show a member\'s photography pins, and their marketplace and diecast listings.',
          'Help prompts on your own profile if you\'re missing a photo, a bio or a car, or aren\'t following anyone yet.',
          'Ask a member with no profile photo to add one.',
        ],
      },
      {
        title: 'Cars',
        items: [
          'Updated car cards and car pages.',
          'Help prompts on your own car if it\'s missing a photo, specs or mods — add them right there.',
          'Ask the owner of a car with no photos to add some; they get a notification.',
          'A mod posted without a photo no longer shows the car\'s photo in its card.',
          'Mileage shows properly, or TMU when it isn\'t known.',
          'The brands page shows a few of each brand\'s cars and how many models are on the site.',
        ],
      },
      {
        title: 'Members',
        items: [
          'A refreshed members list.',
          'Tap a featured member or featured car for a quick preview.',
        ],
      },
      {
        title: 'Events',
        items: [
          'See upcoming events on a map.',
        ],
      },
      {
        title: 'Brands & Models',
        items: [
          'Brand pages have a new look, with model cards that show more at a glance.',
          'A better layout for the grid of cars on a brand\'s page.',
          'Tap a model on a brand\'s page for a page of its own.',
          'Bookmark a model\'s page to get back to it quickly — your bookmarked models are in the menu.',
          'Discussion and resources sections on every model\'s page.',
          'Cars can now have a generation and trim, and each brand\'s models are tidied up to match.',
          'An updated and corrected list of car makes, models and trims.',
        ],
      },
      {
        title: 'Getting Around',
        items: [
          'Small tweaks to how the header menus look and open.',
        ],
      },
      {
        title: 'Fixes',
        items: [
          'Text fields are no longer hidden behind the keyboard.',
          'Porsche no longer appears twice in the list of makes.',
          'Tidied up the car make and model list.',
        ],
      },
    ],
  },
  '1.49': {
    date: 'September 2026',
    groups: [
      {
        title: 'Photography',
        items: [
          'Search an address above the map to pin a spot there, as well as holding the map.',
          'Holding the map asks whether you mean that exact spot or a place nearby — a park, a garage — and names the pin after it.',
          'One pin per place: pinning somewhere already pinned opens that spot so you can add your photos to it.',
          'Pins are a black teardrop with the face of whoever pinned it.',
          'The spot summary is tidier, with bigger photos — tap one to see it full-screen.',
          'Everyone who added photos to a spot shows in a row of faces; tap it for the list.',
          'Tap the name on a spot to see who pinned it.',
          'Only the member who pinned a spot can edit or remove it, from the cog beside their name.',
          'Tag photo spots in a post the way you tag people and cars, and make a new pin from there.',
        ],
      },
      {
        title: 'Getting Around',
        items: [
          'Photography has a bigger tile in the menu, with photos from recent pins.',
        ],
      },
    ],
  },
  '1.47': {
    date: 'September 2026',
    groups: [
      {
        title: 'Photography',
        items: [
          'Adding photos while pinning a spot works again.',
          'Pins are bigger and easier to spot on the map.',
          'Anyone can add their own photos to a spot, with a credit on each one.',
          'See spots as a list instead of the map, from the switch beside the title.',
          'Filter spots to near you, with a radius, or by region — the same filter events use.',
          'Say what kind of place a spot is again, from a shorter list, and filter by it.',
          'On iOS the map opens on where you are.',
        ],
      },
      {
        title: 'Events',
        items: [
          'Event posters show whole, at their own proportions, with the title beneath.',
        ],
      },
      {
        title: 'Marketplace',
        items: [
          'Listings are a two-column grid of cards.',
        ],
      },
      {
        title: 'Getting Around',
        items: [
          'The header menus open with a smoother animation.',
        ],
      },
    ],
  },
  '1.46': {
    date: 'September 2026',
    groups: [
      {
        title: 'Posts',
        items: [
          'Add a poll to a post and let people vote on the options.',
          'The tagging section of the post form is cleaner — search for people, cars and events, with your garage cars ready to tap.',
        ],
      },
      {
        title: 'Routes',
        items: [
          'Create a route without recording it live: mark where you started and finished, then tap the roads you took to pull the route through them.',
        ],
      },
      {
        title: 'Events',
        items: [
          'Event images show at their real proportions instead of being cropped.',
        ],
      },
      {
        title: 'Photography',
        items: [
          'Edit or remove your own spots from the spot summary.',
          'Pins show who pinned the spot at a sensible size.',
          'More fixes in the photography section.',
        ],
      },
    ],
  },
  '1.45': {
    date: 'September 2026',
    groups: [
      {
        title: 'Messages & Comments',
        items: [
          'Writing a message or a comment opens a proper composer above the keyboard — no more keyboard covering what you type.',
          'You can add images to messages, the same as comments.',
        ],
      },
      {
        title: 'Photography',
        items: [
          'The map opens on where you are.',
          'Hold anywhere on the map to pin a photo spot there.',
          'Pinning a spot asks for less — a name, where it is, a note and photos.',
        ],
      },
      {
        title: 'Getting Around',
        items: [
          'The menu and your garage open from their header buttons the way notifications do, and your garage has a fresh look.',
          'No more terms checkbox when logging in — that belongs to signing up.',
        ],
      },
      {
        title: 'Garage & Cars',
        items: [
          'Car cards take their shape from the photo, without the coloured edge and glow.',
        ],
      },
      {
        title: 'Fixes',
        items: [
          'Assorted fixes and improvements.',
        ],
      },
    ],
  },
  '1.44': {
    date: 'September 2026',
    groups: [
      {
        title: 'Marketplace',
        items: [
          'Your existing marketplace posts have been moved over to the new listings.',
        ],
      },
      {
        title: 'Lists',
        items: [
          'Pro members can build lists of members.',
          'Pro members can build lists of cars.',
        ],
      },
      {
        title: 'Groups',
        items: [
          'Group posts are in chronological order.',
          'Preview the members who ask to join your group before you decide.',
        ],
      },
      {
        title: 'Feed & Posts',
        items: [
          'Videos open full screen when you play them, with a close button in the corner.',
        ],
      },
      {
        title: 'Profiles & Members',
        items: [
          'Everyone on the Members screen is listed chronologically.',
          'Behind-the-scenes updates to member records for internal requests.',
        ],
      },
    ],
  },
  '1.43': {
    date: 'September 2026',
    groups: [
      {
        title: 'Marketplace',
        items: [
          'Marketplace listings have been rebuilt from the ground up.',
        ],
      },
      {
        title: 'Custom Alerts',
        items: [
          'Set up custom alerts and hear about it when something you care about shows up — a particular make and model listed for sale, say.',
          'Custom Alerts has its own spot in the menu.',
        ],
      },
      {
        title: 'Getting Around',
        items: [
          'Routes and Marketplace swapped places in the footer menu.',
        ],
      },
    ],
  },
  '1.42': {
    date: 'September 2026',
    groups: [
      {
        title: 'Sign-in',
        items: [
          'Sign in or create an account with Apple or Google.',
        ],
      },
      {
        title: 'Events',
        items: [
          'Events now have regions, and you can filter by region — starting with Near Me, a 100-mile radius around your zip code.',
          'Multi-day events are supported.',
          'Cleaner, more readable cards in Upcoming Events.',
          'The 30-day category filter only lists categories that actually have events.',
          'Refreshed ORS Rally cards.',
        ],
      },
      {
        title: 'Regions & Near Me',
        items: [
          'The events on your home feed start with Near Me.',
          'The Cars and Members screens have the same region and radius filters.',
          'You can edit your zip code.',
          'Cars and members in the listings show a small regional map.',
          "If you're new and not following anyone yet, your first feed is members in your region.",
        ],
      },
      {
        title: 'Garage & Cars',
        items: [
          'Adding a car is a much simpler, cleaner form.',
          'Make and model now come from a full database, so there is no more free text in those fields.',
          "Can't find your car? There's a link in the make and model picker to email us.",
          'You can add photos to mods while creating a car — and mods added there actually save now.',
          "Archive a car to take it out of your feed and your co-owner's.",
          'Transfer a car to another member — handy if you sell it to someone on the app.',
          'A garage with a single car shows it full width on your profile.',
          'Adding a car from "finish setting up your profile" opens the form right there instead of closing the menu.',
        ],
      },
      {
        title: 'Groups',
        items: [
          'Tidier group listing page.',
          "Tapping a group you haven't joined lets you request to join and see who's already in it.",
          'Message a group admin from the group preview.',
          'Preview group members from the summary without leaving for their profile.',
          'Turned down for a group? You get a notification and a way to message the admin.',
          'Creating a group offers regional choices and a custom type, and you can send a batch of invites as you go.',
          'Group filters now include type and region.',
          'Fixed upvoting and downvoting on group posts.',
          'Fixed the length of the member list in the group preview.',
        ],
      },
      {
        title: 'Routes',
        items: [
          'Routes can tag cars, members, events, and groups.',
          'Fixed a problem that stopped you deleting your own route.',
        ],
      },
      {
        title: 'Feed & Posts',
        items: [
          'Videos pause when they scroll out of view, and playback is fixed on post cards outside the home feed.',
          'Posts with several photos show pagination dots.',
          'The create post button moved to the bottom of the form, so you can see every option before posting.',
          'Cleaner layout for suggested members and cars on the home screen.',
          'Featured members and cars are shuffled, so the row changes.',
          'On your own posts, tapping the heart opens the list of who liked it rather than liking it yourself.',
          'The likes list shows usernames only.',
          'Comment counts update as soon as you add or delete a comment, and deleting one closes the comment panel.',
          'Fixed a gallery close button that was hidden on some devices.',
        ],
      },
      {
        title: 'Profiles & Members',
        items: [
          'No banner image? You can upload one straight from your profile.',
          'Searching members or cars opens a quick preview instead of taking you off the screen.',
        ],
      },
      {
        title: 'Notifications',
        items: [
          'Fixed being notified twice when someone mentions you in a comment.',
          'The notifications panel has a cleaner layout and a quicker animation.',
          'Restyled notification settings.',
        ],
      },
      {
        title: 'Pro & Membership',
        items: [
          'Basic members can create up to 3 events a month.',
          "A usage section on your dashboard shows what you've created and your monthly limits.",
          'The Discord is called out as a Pro perk.',
          'Restyled the Pro panel.',
        ],
      },
      {
        title: 'Getting Around',
        items: [
          'A back button sits to the left of the logo on every screen — tapping it also scrolls the content back to the top.',
          'Headings and buttons sit more consistently across the main screens.',
          'Close buttons moved outside the content of a panel.',
          'Dashboard & Settings is easier to find in the menu.',
          'The logo and the add button catch an oil-slick sheen.',
          'Nudged the new post button at the bottom of the screen.',
          'This "What\'s new" panel, at the foot of the menu.',
        ],
      },
    ],
  },
};

/** The notes for a version, or null when that version has none written up. */
export function changelogFor(version: string): ChangelogEntry | null {
  return CHANGELOG[version] ?? null;
}

/**
 * The newest notes there are for `version`: its own, or — when it has none
 * written up yet, or the version can't be read — the latest version before it
 * that does. So the "What's new" button always has something to open.
 */
export function latestChangelog(version: string): { version: string; entry: ChangelogEntry } | null {
  if (version && CHANGELOG[version]) return { version, entry: CHANGELOG[version] };
  const ceiling = version ? ordinal(version) : Infinity;
  const newest = Object.keys(CHANGELOG)
    .filter((v) => ordinal(v) <= ceiling)
    .sort((a, b) => ordinal(b) - ordinal(a))[0]
    ?? Object.keys(CHANGELOG).sort((a, b) => ordinal(b) - ordinal(a))[0];
  return newest ? { version: newest, entry: CHANGELOG[newest] } : null;
}

/**
 * The oldest version the panel reaches back to.
 *
 * The panel shows the running version's notes first and every version since
 * this one after, so someone who skipped a few updates — or simply never
 * opened the panel — still reads what changed. Earlier than this the app
 * was a different thing, and the list would be history rather than news.
 */
export const EARLIEST_SHOWN = '1.42';

/**
 * "1.47" → 1047, for ordering. Versions here are always major.minor, and the
 * minor is a whole number — as Apple compares them, so 1.60 follows 1.51 and a
 * "1.6" would come before it (Apple turned 1.6 and 1.7 away as older builds).
 */
const ordinal = (version: string) => {
  const [major, minor] = version.split('.').map(Number);
  return (major || 0) * 1000 + (minor || 0);
};

/**
 * Every written-up version older than `version` and no older than
 * EARLIEST_SHOWN, newest first — the panel's "Earlier" section.
 */
export function changelogBefore(version: string): { version: string; entry: ChangelogEntry }[] {
  const current = ordinal(version);
  const floor = ordinal(EARLIEST_SHOWN);
  return Object.keys(CHANGELOG)
    .filter((v) => ordinal(v) < current && ordinal(v) >= floor)
    .sort((a, b) => ordinal(b) - ordinal(a))
    .map((v) => ({ version: v, entry: CHANGELOG[v] }));
}
