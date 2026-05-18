import JSZip from "jszip";

export type InstagramStats = {
  overview: {
    exportSize: string;
    totalFiles: number;
    jsonFiles: number;
    mediaFiles: number;
    period: string;
  };
  network: {
    following: number;
    followers: number;
    mutuals: number;
    notFollowingBack: number;
    notFollowedBack: number;
    closeFriends: number;
    hiddenStoryFrom: number;
    pendingRequests: number;
    recentlyUnfollowed: number;
  };
  messages: {
    total: number;
    threads: number;
    sentByYou: number;
    sentByOthers: number;
    textMessages: number;
    mediaMessages: number;
    sharedPosts: number;
    reactions: number;
    uniqueSenders: number;
    peakHours: string;
    peakMonths: Array<{ month: string; count: number }>;
    conversations: Array<{ name: string; count: number; sentByYou: number; sentByOthers: number }>;
  };
  activity: {
    likedPosts: number;
    likedComments: number;
    postComments: number;
    savedPosts: number;
    savedMusic: number;
    storiesPosted: number;
    storiesViewed: number;
    storyLikes: number;
    pollsAnswered: number;
    quizzes: number;
    emojiSliders: number;
    reposts: number;
    recentlyDeleted: number;
    searchQuery: string;
    linkVisit: string;
  };
  algorithm: {
    adsViewed: number;
    postsViewed: number;
    videosWatched: number;
    adMatches: number;
    hiddenAds: number;
    interests: string[];
    otherCategories: string[];
  };
  security: {
    profileChanges: number;
    linkChanges: number;
    bioChanges: number;
    usernameChanges: number;
    emailChanges: number;
    oldUsername: string;
    newUsername: string;
    location: string;
    logins: number;
    passwordChanges: number;
    platforms: Array<{ name: string; count: number }>;
  };
};

type ProgressCallback = (message: string) => void;

type ZipEntry = JSZip.JSZipObject;

const EMPTY_VALUE = "Unavailable";

const mediaExtensions = new Set([
  "jpg",
  "jpeg",
  "png",
  "gif",
  "webp",
  "mp4",
  "mov",
  "m4a",
  "mp3",
  "wav",
  "heic",
  "heif",
]);

export const emptyInstagramData: InstagramStats = {
  overview: {
    exportSize: "No ZIP loaded",
    totalFiles: 0,
    jsonFiles: 0,
    mediaFiles: 0,
    period: EMPTY_VALUE,
  },
  network: {
    following: 0,
    followers: 0,
    mutuals: 0,
    notFollowingBack: 0,
    notFollowedBack: 0,
    closeFriends: 0,
    hiddenStoryFrom: 0,
    pendingRequests: 0,
    recentlyUnfollowed: 0,
  },
  messages: {
    total: 0,
    threads: 0,
    sentByYou: 0,
    sentByOthers: 0,
    textMessages: 0,
    mediaMessages: 0,
    sharedPosts: 0,
    reactions: 0,
    uniqueSenders: 0,
    peakHours: EMPTY_VALUE,
    peakMonths: [],
    conversations: [],
  },
  activity: {
    likedPosts: 0,
    likedComments: 0,
    postComments: 0,
    savedPosts: 0,
    savedMusic: 0,
    storiesPosted: 0,
    storiesViewed: 0,
    storyLikes: 0,
    pollsAnswered: 0,
    quizzes: 0,
    emojiSliders: 0,
    reposts: 0,
    recentlyDeleted: 0,
    searchQuery: EMPTY_VALUE,
    linkVisit: EMPTY_VALUE,
  },
  algorithm: {
    adsViewed: 0,
    postsViewed: 0,
    videosWatched: 0,
    adMatches: 0,
    hiddenAds: 0,
    interests: [],
    otherCategories: [],
  },
  security: {
    profileChanges: 0,
    linkChanges: 0,
    bioChanges: 0,
    usernameChanges: 0,
    emailChanges: 0,
    oldUsername: EMPTY_VALUE,
    newUsername: EMPTY_VALUE,
    location: EMPTY_VALUE,
    logins: 0,
    passwordChanges: 0,
    platforms: [],
  },
};

export async function parseInstagramZip(
  file: File,
  onProgress?: ProgressCallback,
): Promise<InstagramStats> {
  onProgress?.("Opening ZIP");
  const zip = await JSZip.loadAsync(file);
  const entries = Object.values(zip.files).filter((entry) => !entry.dir);
  const normalizedEntries = entries.map((entry) => ({
    entry,
    path: normalizePath(entry.name),
  }));

  const dates: Date[] = [];
  for (const { path } of normalizedEntries) {
    addDateFromMediaPath(path, dates);
  }

  const readJson = async (suffix: string) => {
    const match = normalizedEntries.find(({ path }) => path.endsWith(suffix));
    return match ? readJsonEntry(match.entry) : null;
  };
  const readJsonEntries = async (pattern: RegExp) => {
    const matches = normalizedEntries.filter(({ path }) => pattern.test(path));
    return Promise.all(matches.map(({ entry }) => readJsonEntry(entry)));
  };

  onProgress?.("Reading profile and network data");
  const profile = await readJson("personal_information/personal_information/personal_information.json");
  const followers = (await readJsonEntries(/connections\/followers_and_following\/followers_\d+\.json$/)).flatMap(asArray);
  const followingData = await readJson("connections/followers_and_following/following.json");
  const following = asArray(get(followingData, ["relationships_following"]));
  const closeFriends = asArray(await readJson("connections/followers_and_following/close_friends.json"));
  const hiddenStoryFrom = asArray(await readJson("connections/followers_and_following/hide_story_from.json"));
  const pendingRequests = asArray(await readJson("connections/followers_and_following/pending_follow_requests.json"));
  const recentlyUnfollowed = asArray(await readJson("connections/followers_and_following/recently_unfollowed_profiles.json"));

  const followerNames = new Set(followers.map(extractProfileHandle).filter(Boolean));
  const followingNames = new Set(following.map(extractProfileHandle).filter(Boolean));
  const mutuals = [...followingNames].filter((name) => followerNames.has(name)).length;

  onProgress?.("Reading activity data");
  const likedPosts = asArray(await readJson("your_instagram_activity/likes/liked_posts.json"));
  const likedCommentsData = await readJson("your_instagram_activity/likes/liked_comments.json");
  const postComments = (await readJsonEntries(/your_instagram_activity\/comments\/post_comments_\d+\.json$/)).flatMap(
    asArray,
  );
  const savedPosts = asArray(await readJson("your_instagram_activity/saved/saved_posts.json"));
  const savedMusic = asArray(await readJson("your_instagram_activity/saved/saved_music.json"));
  const storiesData = await readJson("your_instagram_activity/media/stories.json");
  const storiesViewed = asArray(await readJson("your_instagram_activity/story_interactions/stories_viewed.json"));
  const storyLikes = asArray(await readJson("your_instagram_activity/story_interactions/story_likes.json"));
  const polls = asArray(await readJson("your_instagram_activity/story_interactions/polls.json"));
  const quizzes = asArray(await readJson("your_instagram_activity/story_interactions/quizzes.json"));
  const emojiSliders = asArray(await readJson("your_instagram_activity/story_interactions/emoji_sliders.json"));
  const reposts = asArray(await readJson("your_instagram_activity/media/reposts.json"));
  const recentlyDeletedData = await readJson("your_instagram_activity/media/recently_deleted_content.json");
  const recentSearches = await readJson("logged_information/recent_searches/recent_searches.json");
  const linkHistory = await readJson("logged_information/link_history/link_history.json");

  collectTimestamps(
    [
      followers,
      following,
      closeFriends,
      hiddenStoryFrom,
      pendingRequests,
      recentlyUnfollowed,
      likedPosts,
      postComments,
      savedPosts,
      savedMusic,
      storiesViewed,
      storyLikes,
      polls,
      quizzes,
      emojiSliders,
      reposts,
      asArray(get(storiesData, ["ig_stories"])),
      asArray(get(recentlyDeletedData, ["ig_recently_deleted_media"])),
    ],
    dates,
  );

  onProgress?.("Reading ads and recommendation data");
  const adsViewed = asArray(await readJson("ads_information/ads_and_topics/ads_viewed.json"));
  const postsViewed = asArray(await readJson("ads_information/ads_and_topics/posts_viewed.json"));
  const videosWatched = asArray(await readJson("ads_information/ads_and_topics/videos_watched.json"));
  const adMatchesData = await readJson(
    "ads_information/instagram_ads_and_businesses/advertisers_using_your_activity_or_information.json",
  );
  const otherCategoriesData = await readJson(
    "ads_information/instagram_ads_and_businesses/other_categories_used_to_reach_you.json",
  );
  const adPreferencesData = await readJson("ads_information/instagram_ads_and_businesses/ad_preferences.json");
  const aiInterests = asArray(await readJson("your_instagram_activity/ai/interest_categories.json"));
  const hiddenAds = asArray(await readJson("preferences/your_topics/your_ads_see_more/see_less_topics.json"));

  onProgress?.("Reading security data");
  const profileChangesData = await readJson("personal_information/personal_information/profile_changes.json");
  const loginActivityData = await readJson("security_and_login_information/login_and_profile_creation/login_activity.json");
  const passwordChangesData = await readJson(
    "security_and_login_information/login_and_profile_creation/password_change_activity.json",
  );
  const lastKnownLocation = await readJson("security_and_login_information/login_and_profile_creation/last_known_location.json");

  const profileChanges = asArray(get(profileChangesData, ["profile_profile_change"]));
  const loginActivity = asArray(get(loginActivityData, ["account_history_login_history"]));
  const passwordChanges = asArray(get(passwordChangesData, ["account_history_password_change_history"]));
  collectTimestamps([adsViewed, postsViewed, videosWatched, profileChanges, loginActivity, passwordChanges], dates);

  const ownNames = extractOwnNames(profile);
  const messages = await parseMessages(normalizedEntries, ownNames, dates, onProgress);
  const usernameChange = findLatestChange(profileChanges, "username");

  return {
    overview: {
      exportSize: formatBytes(file.size),
      totalFiles: entries.length,
      jsonFiles: normalizedEntries.filter(({ path }) => path.endsWith(".json")).length,
      mediaFiles: normalizedEntries.filter(({ path }) => mediaExtensions.has(extension(path))).length,
      period: formatPeriod(dates),
    },
    network: {
      following: following.length,
      followers: followers.length,
      mutuals,
      notFollowingBack: [...followingNames].filter((name) => !followerNames.has(name)).length,
      notFollowedBack: [...followerNames].filter((name) => !followingNames.has(name)).length,
      closeFriends: closeFriends.length,
      hiddenStoryFrom: hiddenStoryFrom.length,
      pendingRequests: pendingRequests.length,
      recentlyUnfollowed: recentlyUnfollowed.length,
    },
    messages,
    activity: {
      likedPosts: likedPosts.length,
      likedComments: countArray(likedCommentsData, ["likes_comment_likes"]),
      postComments: postComments.length,
      savedPosts: savedPosts.length,
      savedMusic: savedMusic.length,
      storiesPosted: asArray(get(storiesData, ["ig_stories"])).length,
      storiesViewed: storiesViewed.length,
      storyLikes: storyLikes.length,
      pollsAnswered: polls.length,
      quizzes: quizzes.length,
      emojiSliders: emojiSliders.length,
      reposts: reposts.length,
      recentlyDeleted: countArray(recentlyDeletedData, ["ig_recently_deleted_media"]),
      searchQuery: findLabelValue(newestRecord(asRecords(recentSearches)), ["Search query"]) || EMPTY_VALUE,
      linkVisit:
        findLabelValue(newestRecord(asRecords(linkHistory)), [
          "Title of website page you visited",
          "Website link you visited",
        ]) || EMPTY_VALUE,
    },
    algorithm: {
      adsViewed: adsViewed.length,
      postsViewed: postsViewed.length,
      videosWatched: videosWatched.length,
      adMatches: vectorValues(adMatchesData).length,
      hiddenAds: hiddenAds.length,
      interests: uniqueStrings([...entryValues(aiInterests), ...vectorValues(adPreferencesData)].map(cleanInterestLabel)).slice(0, 8),
      otherCategories: uniqueStrings(vectorValues(otherCategoriesData)).slice(0, 8),
    },
    security: {
      profileChanges: profileChanges.length,
      linkChanges: countChanges(profileChanges, ["link", "website"]),
      bioChanges: countChanges(profileChanges, ["bio"]),
      usernameChanges: countChanges(profileChanges, ["username"]),
      emailChanges: countChanges(profileChanges, ["email"]),
      oldUsername: usernameChange?.previous || EMPTY_VALUE,
      newUsername: usernameChange?.next || EMPTY_VALUE,
      location: extractLocation(lastKnownLocation) || EMPTY_VALUE,
      logins: loginActivity.length,
      passwordChanges: passwordChanges.length,
      platforms: topCounts(loginActivity.map(extractPlatform).filter(Boolean), 8).map(([name, count]) => ({
        name,
        count,
      })),
    },
  };
}

async function parseMessages(
  entries: Array<{ entry: ZipEntry; path: string }>,
  ownNames: Set<string>,
  dates: Date[],
  onProgress?: ProgressCallback,
): Promise<InstagramStats["messages"]> {
  const messageEntries = entries.filter(({ path }) =>
    /your_instagram_activity\/messages\/(?:inbox|archived_threads|filtered_threads|hidden_threads)\/.+\/message_\d+\.json$/.test(
      path,
    ),
  );
  const threadCounts = new Map<string, { name: string; count: number; sentByYou: number; sentByOthers: number }>();
  const senders = new Set<string>();
  const hourCounts = new Map<number, number>();
  const monthCounts = new Map<string, number>();
  let total = 0;
  let sentByYou = 0;
  let textMessages = 0;
  let mediaMessages = 0;
  let sharedPosts = 0;
  let reactions = 0;

  for (let index = 0; index < messageEntries.length; index += 1) {
    if (index % 25 === 0) {
      onProgress?.(`Reading messages ${index + 1}/${messageEntries.length}`);
    }

    const { entry, path } = messageEntries[index];
    const data = await readJsonEntry(entry);
    const messages = asArray(get(data, ["messages"]));
    const threadKey = path.replace(/\/message_\d+\.json$/, "");
    const existing = threadCounts.get(threadKey);
    const title = repairText(asString(get(data, ["title"])) || "Untitled thread");

    const threadStats = {
      name: existing?.name || title,
      count: (existing?.count || 0) + messages.length,
      sentByYou: existing?.sentByYou || 0,
      sentByOthers: existing?.sentByOthers || 0,
    };

    total += messages.length;

    for (const message of messages) {
      const sender = repairText(asString(get(message, ["sender_name"])));
      if (sender) {
        senders.add(sender);
        if (ownNames.has(normalizeIdentity(sender))) {
          sentByYou += 1;
          threadStats.sentByYou += 1;
        } else {
          threadStats.sentByOthers += 1;
        }
      } else {
        threadStats.sentByOthers += 1;
      }

      if (asString(get(message, ["content"]))) {
        textMessages += 1;
      }
      if (
        get(message, ["photos"]) ||
        get(message, ["videos"]) ||
        get(message, ["audio_files"]) ||
        get(message, ["files"]) ||
        get(message, ["gifs"]) ||
        get(message, ["sticker"])
      ) {
        mediaMessages += 1;
      }
      if (get(message, ["share"])) {
        sharedPosts += 1;
      }

      reactions += asArray(get(message, ["reactions"])).length;

      const timestamp = asNumber(get(message, ["timestamp_ms"]));
      const date = timestampToDate(timestamp);
      if (date) {
        dates.push(date);
        hourCounts.set(date.getHours(), (hourCounts.get(date.getHours()) || 0) + 1);
        const monthKey = monthFormatter.format(date);
        monthCounts.set(monthKey, (monthCounts.get(monthKey) || 0) + 1);
      }
    }

    threadCounts.set(threadKey, threadStats);
  }

  const peakHours = [...hourCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([hour]) => formatHour(hour))
    .join(", ");

  return {
    total,
    threads: [...threadCounts.values()].filter((thread) => thread.count > 0).length,
    sentByYou,
    sentByOthers: Math.max(total - sentByYou, 0),
    textMessages,
    mediaMessages,
    sharedPosts,
    reactions,
    uniqueSenders: senders.size,
    peakHours: peakHours || EMPTY_VALUE,
    peakMonths: [...monthCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([month, count]) => ({ month, count })),
    conversations: [...threadCounts.values()]
      .sort((a, b) => b.count - a.count)
  };
}

async function readJsonEntry(entry: ZipEntry): Promise<unknown> {
  const text = await entry.async("string");
  return JSON.parse(text);
}

function normalizePath(path: string) {
  return path.replace(/\\/g, "/").replace(/^\/+/, "").toLowerCase();
}

function extension(path: string) {
  return path.split(".").pop()?.toLowerCase() || "";
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asRecords(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  return value && typeof value === "object" ? [value] : [];
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function get(value: unknown, path: string[]): unknown {
  let current = value;
  for (const key of path) {
    if (!current || typeof current !== "object" || !(key in current)) return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

function countArray(value: unknown, path: string[]) {
  return asArray(get(value, path)).length;
}

function formatBytes(bytes: number) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

function extractProfileHandle(entry: unknown) {
  const value = asString(get(entry, ["string_list_data", "0", "value"])) || asString(get(entry, ["title"]));
  return normalizeIdentity(value);
}

function normalizeIdentity(value: string) {
  return repairText(value).trim().toLowerCase();
}

function extractOwnNames(profile: unknown) {
  const profileRecord = get(profile, ["profile_user", "0", "string_map_data"]);
  const names = [
    mapValue(profileRecord, "Name"),
    mapValue(profileRecord, "Username"),
  ];
  return new Set(names.map(normalizeIdentity).filter(Boolean));
}

function mapValue(record: unknown, key: string) {
  return asString(get(record, [key, "value"]));
}

function repairText(value: string) {
  if (!value || !/[ÃÂâà]/.test(value)) return value;

  try {
    const bytes = new Uint8Array([...value].map((char) => char.charCodeAt(0) & 0xff));
    const decoded = new TextDecoder("utf-8").decode(bytes);
    return textScore(decoded) > textScore(value) ? decoded : value;
  } catch {
    return value;
  }
}

function textScore(value: string) {
  const badMarkers = (value.match(/[ÃÂâà�]/g) || []).length;
  const letters = (value.match(/[\p{Letter}\p{Number}]/gu) || []).length;
  return letters - badMarkers * 5;
}

function addDateFromMediaPath(path: string, dates: Date[]) {
  const match = path.match(/(?:^|\/)(20\d{2})(0[1-9]|1[0-2])(?:\/|$)/);
  if (match) {
    dates.push(new Date(Number(match[1]), Number(match[2]) - 1, 1));
  }
}

function collectTimestamps(groups: unknown[][], dates: Date[]) {
  for (const group of groups) {
    for (const item of group) {
      const timestamp = asNumber(get(item, ["timestamp"])) ?? asNumber(get(item, ["creation_timestamp"]));
      const date = timestampToDate(timestamp);
      if (date) dates.push(date);
    }
  }
}

function timestampToDate(timestamp: number | null) {
  if (!timestamp) return null;
  const millis = timestamp > 10_000_000_000 ? timestamp : timestamp * 1000;
  const date = new Date(millis);
  return Number.isNaN(date.getTime()) ? null : date;
}

const monthFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
});

function formatPeriod(dates: Date[]) {
  if (!dates.length) return EMPTY_VALUE;
  const sorted = dates.filter((date) => !Number.isNaN(date.getTime())).sort((a, b) => a.getTime() - b.getTime());
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (!first || !last) return EMPTY_VALUE;
  const start = monthFormatter.format(first);
  const end = monthFormatter.format(last);
  return start === end ? start : `${start} - ${end}`;
}

function formatHour(hour: number) {
  const normalized = hour % 12 || 12;
  return `${normalized} ${hour < 12 ? "AM" : "PM"}`;
}

function vectorValues(value: unknown) {
  const labelValues = asArray(get(value, ["label_values"]));
  return uniqueStrings(
    labelValues.flatMap((labelValue) =>
      asArray(get(labelValue, ["vec"]))
        .map((item) => repairText(asString(get(item, ["value"])).trim()))
        .filter(Boolean),
    ),
  );
}

function entryValues(entries: unknown[]) {
  return entries
    .flatMap((entry) => asArray(get(entry, ["label_values"])))
    .map((labelValue) => repairText(asString(get(labelValue, ["value"])).trim()))
    .filter(Boolean);
}

function uniqueStrings(values: string[]) {
  return [...new Set(values.map(repairText).map((value) => value.trim()).filter(Boolean))];
}

function cleanInterestLabel(value: string) {
  const cleaned = repairText(value)
    .replace(/^the user might be interested in\s+/i, "")
    .replace(/^user might be interested in\s+/i, "")
    .replace(/^interested in\s+/i, "")
    .trim();

  return cleaned ? sentenceCase(cleaned) : "";
}

function sentenceCase(value: string) {
  const lower = value.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function newestRecord(records: unknown[]) {
  return [...records].sort((a, b) => timestampOf(b) - timestampOf(a))[0];
}

function timestampOf(value: unknown) {
  return (
    asNumber(get(value, ["timestamp"])) ??
    asNumber(get(value, ["creation_timestamp"])) ??
    asNumber(get(value, ["string_map_data", "Change Date", "timestamp"])) ??
    0
  );
}

function findLabelValue(value: unknown, labels: string[]) {
  const normalizedLabels = labels.map((label) => label.toLowerCase());
  const labelValues = asArray(get(value, ["label_values"]));
  for (const labelValue of labelValues) {
    const label = asString(get(labelValue, ["label"])).toLowerCase();
    if (normalizedLabels.includes(label)) {
      const found = asString(get(labelValue, ["value"]));
      if (found) return repairText(found);
    }
  }
  return "";
}

function countChanges(changes: unknown[], keywords: string[]) {
  return changes.filter((change) => {
    const changed = mapValue(get(change, ["string_map_data"]), "Changed").toLowerCase();
    return keywords.some((keyword) => changed.includes(keyword));
  }).length;
}

function findLatestChange(changes: unknown[], keyword: string) {
  const match = [...changes]
    .filter((change) => mapValue(get(change, ["string_map_data"]), "Changed").toLowerCase().includes(keyword))
    .sort((a, b) => timestampOf(b) - timestampOf(a))[0];
  if (!match) return null;
  const fields = get(match, ["string_map_data"]);
  return {
    previous: repairText(mapValue(fields, "Previous Value")) || EMPTY_VALUE,
    next: repairText(mapValue(fields, "New Value")) || EMPTY_VALUE,
  };
}

function extractLocation(value: unknown) {
  const candidates = [
    "City",
    "Region",
    "Country",
    "Location",
    "Last Known Location",
  ];
  const labelValues = asArray(get(value, ["label_values"]));
  const parts = candidates
    .map((label) => {
      const match = labelValues.find((item) => asString(get(item, ["label"])).toLowerCase() === label.toLowerCase());
      return match ? repairText(asString(get(match, ["value"]))) : "";
    })
    .filter(Boolean);
  return uniqueStrings(parts).join(", ");
}

function extractPlatform(login: unknown) {
  const userAgent = mapValue(get(login, ["string_map_data"]), "User Agent").toLowerCase();
  if (/iphone|ios/.test(userAgent)) return "iPhone / iOS";
  if (/ipad/.test(userAgent)) return "iPadOS";
  if (/android/.test(userAgent)) return "Android";
  if (/windows/.test(userAgent)) return "Windows web";
  if (/macintosh|mac os/.test(userAgent)) return "Mac web";
  if (/linux/.test(userAgent)) return "Linux web";
  return userAgent ? "Other" : "";
}

function topCounts(values: string[], limit: number) {
  const counts = new Map<string, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);
}
