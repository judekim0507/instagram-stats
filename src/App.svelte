<script lang="ts">
  import {
    Moon, RefreshCw, Search, Settings, Sun, X, Activity, MessageCircle,
    Target, Lock, Users, ShieldCheck, Database, CalendarClock, Link, Clock,
    Upload, FileArchive, LoaderCircle, AlertCircle
  } from "@lucide/svelte";
  import { emptyInstagramData, parseInstagramZip, type InstagramStats } from "@/lib/data";
  import { cn } from "@/lib/utils";

  let resolvedTheme = $state<"light" | "dark">("light");
  let showSettings = $state(false);
  let renderedPanel = $state<"settings" | "main" | null>("main");
  let activeTab = $state("overview");
  let data = $state.raw<InstagramStats>(emptyInstagramData);
  let loadedFileName = $state("");
  let uploadStatus = $state("Upload your Instagram data ZIP to calculate stats locally.");
  let uploadError = $state("");
  let isParsing = $state(false);
  let hasLoadedData = $state(false);
  let conversationFilter = $state<"all" | "sent" | "received">("all");
  
  const TABS = [
    { id: "overview", label: "Overview" },
    { id: "network", label: "Network" },
    { id: "messages", label: "Messages" },
    { id: "activity", label: "Activity" },
    { id: "algorithm", label: "Algorithm" },
    { id: "security", label: "Security" },
  ];

  const CONVERSATION_FILTERS = [
    { id: "all", label: "Everything" },
    { id: "sent", label: "I sent" },
    { id: "received", label: "Sent me" },
  ] as const;

  const filteredConversations = $derived.by(() => {
    return data.messages.conversations
      .map((conversation) => ({
        ...conversation,
        visibleCount: conversationCount(conversation),
      }))
      .filter((conversation) => conversation.visibleCount > 0)
      .sort((a, b) => b.visibleCount - a.visibleCount)
      .slice(0, 10);
  });

  const conversationTotal = $derived.by(() => {
    if (conversationFilter === "sent") return data.messages.sentByYou;
    if (conversationFilter === "received") return data.messages.sentByOthers;
    return data.messages.total;
  });

  const conversationMetricLabel = $derived.by(() => {
    if (conversationFilter === "sent") return "sent by you";
    if (conversationFilter === "received") return "sent to you";
    return "messages";
  });

  function toggleSettings() {
    showSettings = !showSettings;
    renderedPanel = showSettings ? "settings" : "main";
  }

  function setTheme(theme: "light" | "dark") {
    resolvedTheme = theme;
    document.documentElement.classList.toggle("dark", theme === "dark");
  }

  const formatNumber = (num: number | string) => {
    if (typeof num === 'string') return num;
    return new Intl.NumberFormat("en-US").format(num);
  };

  const percentOf = (count: number, total: number) => {
    if (!total) return "0.0";
    return ((count / total) * 100).toFixed(1);
  };

  function conversationCount(conversation: InstagramStats["messages"]["conversations"][number]) {
    if (conversationFilter === "sent") return conversation.sentByYou;
    if (conversationFilter === "received") return conversation.sentByOthers;
    return conversation.count;
  }

  async function handleZipUpload(file: File | undefined) {
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".zip")) {
      uploadError = "Choose the ZIP file from your Instagram export.";
      return;
    }

    isParsing = true;
    hasLoadedData = false;
    uploadError = "";
    loadedFileName = file.name;
    uploadStatus = "Starting import";

    try {
      data = await parseInstagramZip(file, (message) => {
        uploadStatus = message;
      });
      hasLoadedData = true;
      uploadStatus = "Stats generated from this ZIP";
      activeTab = "overview";
      renderedPanel = "main";
      showSettings = false;
    } catch (error) {
      data = emptyInstagramData;
      hasLoadedData = false;
      uploadError = error instanceof Error ? error.message : "Could not read this ZIP.";
      uploadStatus = "Import failed";
    } finally {
      isParsing = false;
    }
  }

  function handleFileInput(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    void handleZipUpload(input.files?.[0]);
    input.value = "";
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault();
    void handleZipUpload(event.dataTransfer?.files?.[0]);
  }

  const inputClass = "h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base transition-colors outline-none md:text-sm dark:bg-input/30 disabled:pointer-events-none disabled:opacity-100 font-mono text-foreground bg-muted/5 border-dashed focus-visible:ring-1 focus-visible:ring-border";
  const avatarClass = "group/avatar relative flex size-8 shrink-0 rounded-full select-none after:absolute after:inset-0 after:rounded-full after:border after:border-border after:mix-blend-darken data-[size=lg]:size-10 data-[size=sm]:size-6 dark:after:mix-blend-lighten";

  function instagramLogoMotion(node: HTMLElement) {
    const value = { rotate: -3, scale: 1, y: 0 };
    const velocity = { rotate: 0, scale: 0, y: 0 };
    let target = { rotate: -3, scale: 1, y: 0 };
    let frame = 0;
    let lastTime = performance.now();

    const render = () => {
      node.style.transform = `rotate(${value.rotate}deg) scale(${value.scale}) translateY(${value.y}px)`;
    };

    const step = (time: number) => {
      const dt = Math.min((time - lastTime) / 1000, 0.032);
      lastTime = time;

      let moving = false;
      for (const key of ["rotate", "scale", "y"] as const) {
        const displacement = target[key] - value[key];
        const spring = displacement * 400;
        const damper = velocity[key] * 10;
        const acceleration = spring - damper;

        velocity[key] += acceleration * dt;
        value[key] += velocity[key] * dt;

        if (Math.abs(displacement) > 0.001 || Math.abs(velocity[key]) > 0.001) {
          moving = true;
        } else {
          value[key] = target[key];
          velocity[key] = 0;
        }
      }

      render();

      if (moving) {
        frame = window.requestAnimationFrame(step);
      } else {
        frame = 0;
      }
    };

    const animateTo = (next: typeof target) => {
      target = next;
      lastTime = performance.now();
      if (frame === 0) {
        frame = window.requestAnimationFrame(step);
      }
    };

    const handlePointerEnter = () => animateTo({ rotate: 4, scale: 1.1, y: -2 });
    const handlePointerLeave = () => animateTo({ rotate: -3, scale: 1, y: 0 });

    render();
    node.addEventListener("pointerenter", handlePointerEnter);
    node.addEventListener("pointerleave", handlePointerLeave);

    return {
      destroy() {
        node.removeEventListener("pointerenter", handlePointerEnter);
        node.removeEventListener("pointerleave", handlePointerLeave);
        if (frame) cancelAnimationFrame(frame);
      }
    };
  }
</script>

<main class="mx-auto w-full max-w-2xl sm:border-x border-dotted px-4 sm:px-8 pt-16 pb-16 flex flex-1 flex-col gap-12 border-border min-h-screen">
  <section class="hero">
    <div class="motion-rise flex items-center justify-between">
      <div class="flex items-center gap-2.5">
        <div use:instagramLogoMotion>
          <img src="/instagram.svg" alt="Instagram" width="28" height="28" class="drop-shadow-md rounded-[6px]" />
        </div>
        <h1 class="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">Instagram Stats</h1>
      </div>

      <div class="flex items-center gap-2">
        <button type="button" onclick={toggleSettings} class="motion-control relative p-2 rounded-md hover:bg-muted/50 transition-colors text-muted-foreground hover:text-foreground outline-none flex items-center justify-center">
          {#if showSettings}<X class="h-4 w-4" />{:else}<Settings class="h-4 w-4" />{/if}
        </button>
        <button type="button" onclick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")} class="motion-control relative p-2 rounded-md hover:bg-muted/50 transition-colors text-muted-foreground hover:text-foreground outline-none flex items-center justify-center">
          {#if resolvedTheme === "dark"}<Moon class="h-4 w-4" />{:else}<Sun class="h-4 w-4" />{/if}
        </button>
      </div>
    </div>
  </section>

  {#if !hasLoadedData || isParsing || uploadError}
    <section
      class="motion-rise-delay-1 rounded-lg border border-dashed border-border bg-muted/20 p-4"
      role="group"
      aria-label="Instagram ZIP upload"
      ondragover={(event) => event.preventDefault()}
      ondrop={handleDrop}
    >
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex min-w-0 items-center gap-3">
          <div class="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground">
            {#if isParsing}
              <LoaderCircle class="h-4 w-4 animate-spin" />
            {:else}
              <FileArchive class="h-4 w-4" />
            {/if}
          </div>
          <div class="min-w-0">
            {#if !loadedFileName}
              <p class="truncate text-sm font-medium text-foreground">
                Instagram export ZIP
              </p>
            {/if}
            <p class={cn("text-xs", uploadError ? "text-destructive" : "text-muted-foreground")}>
              {loadedFileName && !uploadError ? `${loadedFileName} - ${uploadStatus}` : uploadError || uploadStatus}
            </p>
          </div>
        </div>

        <label
          for="zip-upload"
          class={cn(
            "inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-md border border-border bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted/60",
            isParsing && "pointer-events-none opacity-60"
          )}
        >
          {#if uploadError}<AlertCircle class="h-4 w-4" />{:else}<Upload class="h-4 w-4" />{/if}
          <span>{isParsing ? "Reading" : "Upload ZIP"}</span>
        </label>
        <input
          id="zip-upload"
          type="file"
          accept=".zip,application/zip,application/x-zip-compressed"
          class="sr-only"
          disabled={isParsing}
          onchange={handleFileInput}
        />
      </div>
    </section>
  {/if}

  {#if renderedPanel === "settings"}
    <section class="flex flex-col gap-8 animate-in fade-in duration-300">
      <div class="flex items-center gap-3">
        <h2 class="text-lg font-semibold tracking-tight text-foreground">Configuration</h2>
      </div>
      <div class="grid gap-8 sm:grid-cols-2">
        <div class="space-y-4">
          <div class="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-muted-foreground border-b border-dashed border-border pb-2">
            <Settings class="h-3 w-3" />
            <span>Preferences</span>
          </div>
          <div class="grid gap-4">
            <div class="grid gap-2">
              <label for="export-format" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Export Format</label>
              <input id="export-format" disabled class={inputClass} value="JSON" />
            </div>
          </div>
        </div>
      </div>
    </section>
  {:else if hasLoadedData}
    <section class="flex flex-col gap-8">
      
      <!-- Native style tabs -->
      <div class="flex flex-wrap items-center gap-1.5 p-1 bg-muted/40 rounded-[10px] border border-border/50 w-full">
        {#each TABS as tab (tab.id)}
          <button class="flex-1 sm:flex-none px-3 py-1.5 text-sm font-medium rounded-md transition-all {activeTab === tab.id ? 'bg-background shadow-sm border border-border/50 text-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'}" onclick={() => activeTab = tab.id}>
            {tab.label}
          </button>
        {/each}
      </div>

      {#if activeTab === "overview"}
        <div class="flex flex-col gap-8 animate-in fade-in duration-300">
          <div class="space-y-4">
            <div class="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-muted-foreground border-b border-dashed border-border pb-2">
              <Database class="h-3 w-3" />
              <span>Export Metadata</span>
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="grid gap-2">
                <label for="export-size" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Total Size</label>
                <input id="export-size" disabled class={inputClass} value="{data.overview.exportSize}" />
              </div>
              <div class="grid gap-2">
                <label for="total-files" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Files / JSONs</label>
                <input id="total-files" disabled class={inputClass} value="{formatNumber(data.overview.totalFiles)} / {formatNumber(data.overview.jsonFiles)}" />
              </div>
              <div class="grid gap-2">
                <label for="media-files" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Media Files</label>
                <input id="media-files" disabled class={inputClass} value="{formatNumber(data.overview.mediaFiles)}" />
              </div>
              <div class="grid gap-2">
                <label for="period" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Period Covered</label>
                <input id="period" disabled class={inputClass} value="{data.overview.period}" />
              </div>
            </div>
          </div>
        </div>

      {:else if activeTab === "network"}
        <div class="flex flex-col gap-8 animate-in fade-in duration-300">
          <div class="space-y-4">
            <div class="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-muted-foreground border-b border-dashed border-border pb-2">
              <Users class="h-3 w-3" />
              <span>Social Graph Dynamics</span>
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="grid gap-2">
                <label for="following" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Following</label>
                <input id="following" disabled class={inputClass} value="{formatNumber(data.network.following)}" />
              </div>
              <div class="grid gap-2">
                <label for="followers" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Followers</label>
                <input id="followers" disabled class={inputClass} value="{formatNumber(data.network.followers)}" />
              </div>
              <div class="grid gap-2">
                <label for="mutuals" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Mutuals</label>
                <input id="mutuals" disabled class={cn(inputClass, "text-emerald-500 dark:text-emerald-400")} value="{formatNumber(data.network.mutuals)}" />
              </div>
              <div class="grid gap-2">
                <label for="close-friends" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Close Friends</label>
                <input id="close-friends" disabled class={cn(inputClass, "text-emerald-500 dark:text-emerald-400")} value="{formatNumber(data.network.closeFriends)}" />
              </div>
            </div>
          </div>
          <div class="space-y-4">
            <div class="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-muted-foreground border-b border-dashed border-border pb-2">
              <RefreshCw class="h-3 w-3" />
              <span>Imbalances</span>
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="grid gap-2">
                <label for="not-following-back" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Not Following Back</label>
                <input id="not-following-back" disabled class={cn(inputClass, "text-destructive")} value="{formatNumber(data.network.notFollowingBack)}" />
              </div>
              <div class="grid gap-2">
                <label for="not-followed-back" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Not Followed Back</label>
                <input id="not-followed-back" disabled class={cn(inputClass, "text-destructive")} value="{formatNumber(data.network.notFollowedBack)}" />
              </div>
              <div class="grid gap-2">
                <label for="pending-requests" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Pending Sent</label>
                <input id="pending-requests" disabled class={inputClass} value="{formatNumber(data.network.pendingRequests)}" />
              </div>
              <div class="grid gap-2">
                <label for="recently-unfollowed" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Recently Unfollowed</label>
                <input id="recently-unfollowed" disabled class={cn(inputClass, "text-orange-500")} value="{formatNumber(data.network.recentlyUnfollowed)}" />
              </div>
            </div>
          </div>
        </div>

      {:else if activeTab === "messages"}
        <div class="flex flex-col gap-8 animate-in fade-in duration-300">
          <div class="space-y-4">
            <div class="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-muted-foreground border-b border-dashed border-border pb-2">
              <Activity class="h-3 w-3" />
              <span>Volume Metrics</span>
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="grid gap-2">
                <label for="total-msgs" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Total Messages</label>
                <input id="total-msgs" disabled class={inputClass} value="{formatNumber(data.messages.total)}" />
              </div>
              <div class="grid gap-2">
                <label for="threads" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Active Threads / Senders</label>
                <input id="threads" disabled class={inputClass} value="{formatNumber(data.messages.threads)} / {formatNumber(data.messages.uniqueSenders)}" />
              </div>
              <div class="grid gap-2">
                <label for="sent-you" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Sent by You / Others</label>
                <input id="sent-you" disabled class={inputClass} value="{formatNumber(data.messages.sentByYou)} / {formatNumber(data.messages.sentByOthers)}" />
              </div>
              <div class="grid gap-2">
                <label for="msg-types" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Text / Media / Shares</label>
                <input id="msg-types" disabled class={inputClass} value="{formatNumber(data.messages.textMessages)} / {formatNumber(data.messages.mediaMessages)} / {formatNumber(data.messages.sharedPosts)}" />
              </div>
              <div class="grid gap-2">
                <label for="reactions" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Reactions</label>
                <input id="reactions" disabled class={inputClass} value="{formatNumber(data.messages.reactions)}" />
              </div>
              <div class="grid gap-2">
                <label for="peak-hours" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Peak Hours</label>
                <input id="peak-hours" disabled class={inputClass} value="{data.messages.peakHours}" />
              </div>
            </div>
          </div>

          <div class="space-y-4">
            <div class="flex flex-col gap-3 border-b border-dashed border-border pb-2 sm:flex-row sm:items-center sm:justify-between">
              <div class="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-muted-foreground">
                <MessageCircle class="h-3 w-3" />
                <span>Highest Frequency Nodes (Top 10)</span>
              </div>
              <div class="flex items-center gap-1 rounded-[10px] border border-border/50 bg-muted/40 p-1">
                {#each CONVERSATION_FILTERS as filter (filter.id)}
                  <button
                    type="button"
                    aria-pressed={conversationFilter === filter.id}
                    class={cn(
                      "h-7 rounded-md px-2.5 text-xs font-medium transition-colors",
                      conversationFilter === filter.id
                        ? "border border-border/50 bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                    )}
                    onclick={() => conversationFilter = filter.id}
                  >
                    {filter.label}
                  </button>
                {/each}
              </div>
            </div>
            <div class="flex flex-col">
              {#each filteredConversations as convo, i (convo.name)}
                <div class="flex items-center justify-between py-2.5 group/row hover:bg-muted/50 px-2 -mx-2 rounded-lg transition-colors">
                  <div class="flex items-center gap-3 min-w-0">
                    <div class={avatarClass}>
                      <div class="w-full h-full bg-muted/50 border border-border flex items-center justify-center rounded-full text-xs font-medium text-muted-foreground">
                        {i+1}
                      </div>
                    </div>
                    <div class="flex flex-col min-w-0">
                      <span class="text-sm font-medium truncate text-foreground">{convo.name}</span>
                      <span class="text-xs text-muted-foreground truncate">{formatNumber(convo.visibleCount)} {conversationMetricLabel}</span>
                    </div>
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    <span class="h-7 px-3 flex items-center justify-center text-xs font-mono font-medium rounded-md bg-secondary text-secondary-foreground border border-border/50">
                      {percentOf(convo.visibleCount, conversationTotal)}%
                    </span>
                  </div>
                </div>
              {:else}
                <div class="py-6 text-center text-sm text-muted-foreground">
                  Upload a ZIP to populate conversation rankings.
                </div>
              {/each}
            </div>
          </div>

          <div class="space-y-4">
            <div class="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-muted-foreground border-b border-dashed border-border pb-2">
              <CalendarClock class="h-3 w-3" />
              <span>Peak Monthly Volume</span>
            </div>
            <div class="flex flex-col">
              {#each data.messages.peakMonths as month (month.month)}
                <div class="flex items-center justify-between py-2.5 group/row hover:bg-muted/50 px-2 -mx-2 rounded-lg transition-colors">
                  <span class="text-sm font-medium text-foreground">{month.month}</span>
                  <span class="text-xs text-muted-foreground font-mono">{formatNumber(month.count)} msgs</span>
                </div>
              {/each}
            </div>
          </div>
        </div>

      {:else if activeTab === "activity"}
        <div class="flex flex-col gap-8 animate-in fade-in duration-300">
          <div class="space-y-4">
            <div class="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-muted-foreground border-b border-dashed border-border pb-2">
              <Activity class="h-3 w-3" />
              <span>Interactions</span>
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="grid gap-2">
                <label for="liked-posts" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Liked Posts / Comments</label>
                <input id="liked-posts" disabled class={inputClass} value="{formatNumber(data.activity.likedPosts)} / {formatNumber(data.activity.likedComments)}" />
              </div>
              <div class="grid gap-2">
                <label for="post-comments" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Comments Made</label>
                <input id="post-comments" disabled class={inputClass} value="{formatNumber(data.activity.postComments)}" />
              </div>
              <div class="grid gap-2">
                <label for="saved-posts" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Saved Posts</label>
                <input id="saved-posts" disabled class={inputClass} value="{formatNumber(data.activity.savedPosts)}" />
              </div>
              <div class="grid gap-2">
                <label for="reposts" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Reposts</label>
                <input id="reposts" disabled class={inputClass} value="{formatNumber(data.activity.reposts)}" />
              </div>
            </div>
          </div>

          <div class="space-y-4">
            <div class="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-muted-foreground border-b border-dashed border-border pb-2">
              <Search class="h-3 w-3" />
              <span>Stories & Media</span>
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="grid gap-2">
                <label for="stories-posted" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Stories Posted / Viewed</label>
                <input id="stories-posted" disabled class={inputClass} value="{formatNumber(data.activity.storiesPosted)} / {formatNumber(data.activity.storiesViewed)}" />
              </div>
              <div class="grid gap-2">
                <label for="story-likes" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Story Likes</label>
                <input id="story-likes" disabled class={inputClass} value="{formatNumber(data.activity.storyLikes)}" />
              </div>
              <div class="grid gap-2">
                <label for="interactive" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Polls / Quizzes / Sliders</label>
                <input id="interactive" disabled class={inputClass} value="{data.activity.pollsAnswered} / {data.activity.quizzes} / {data.activity.emojiSliders}" />
              </div>
            </div>
          </div>

          <div class="space-y-4">
            <div class="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-muted-foreground border-b border-dashed border-border pb-2">
              <Link class="h-3 w-3" />
              <span>Links & Search</span>
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="grid gap-2">
                <label for="search-query" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Recent Search</label>
                <input id="search-query" disabled class={inputClass} value="{data.activity.searchQuery}" />
              </div>
              <div class="grid gap-2">
                <label for="link-visit" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Recent Link</label>
                <input id="link-visit" disabled class={inputClass} value="{data.activity.linkVisit}" />
              </div>
            </div>
          </div>
        </div>

      {:else if activeTab === "algorithm"}
        <div class="flex flex-col gap-8 animate-in fade-in duration-300">
          <div class="space-y-4">
            <div class="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-muted-foreground border-b border-dashed border-border pb-2">
              <Lock class="h-3 w-3" />
              <span>Broker Tracking</span>
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="grid gap-2">
                <label for="ad-matches" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Advertiser Audiences Match</label>
                <input id="ad-matches" disabled class={cn(inputClass, "text-destructive")} value="{formatNumber(data.algorithm.adMatches)}" />
              </div>
              <div class="grid gap-2">
                <label for="ads-viewed" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Ads / Posts Viewed</label>
                <input id="ads-viewed" disabled class={inputClass} value="{formatNumber(data.algorithm.adsViewed)} / {formatNumber(data.algorithm.postsViewed)}" />
              </div>
            </div>
          </div>

          <div class="space-y-4">
            <div class="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-muted-foreground border-b border-dashed border-border pb-2">
              <Target class="h-3 w-3" />
              <span>Extracted Interests (AI Generated)</span>
            </div>
            <div class="flex flex-wrap gap-2">
              {#each data.algorithm.interests as interest (interest)}
                <span class="inline-flex max-w-full items-center rounded-md border border-border bg-muted/30 px-3 py-1.5 text-sm font-medium text-foreground">
                  {interest}
                </span>
              {:else}
                <p class="text-sm text-muted-foreground">No interest data found in this export.</p>
              {/each}
            </div>
          </div>

          <div class="space-y-4">
            <div class="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-muted-foreground border-b border-dashed border-border pb-2">
              <Target class="h-3 w-3" />
              <span>Extracted Categories (Advertiser Inferred)</span>
            </div>
            <div class="grid gap-2 sm:grid-cols-2">
              {#each data.algorithm.otherCategories as category (category)}
                <span class="inline-flex min-h-9 items-center rounded-md border border-dashed border-border bg-muted/10 px-3 py-2 text-sm font-medium leading-snug text-foreground">
                  {category}
                </span>
              {:else}
                <p class="text-sm text-muted-foreground sm:col-span-2">No advertiser category data found in this export.</p>
              {/each}
            </div>
          </div>
        </div>

      {:else if activeTab === "security"}
        <div class="flex flex-col gap-8 animate-in fade-in duration-300">
          <div class="space-y-4">
            <div class="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-muted-foreground border-b border-dashed border-border pb-2">
              <ShieldCheck class="h-3 w-3" />
              <span>Account Changes</span>
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="grid gap-2">
                <label for="profile-changes" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Total Profile Changes</label>
                <input id="profile-changes" disabled class={inputClass} value="{data.security.profileChanges}" />
              </div>
              <div class="grid gap-2">
                <label for="change-types" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Link / Bio / Username</label>
                <input id="change-types" disabled class={inputClass} value="{data.security.linkChanges} / {data.security.bioChanges} / {data.security.usernameChanges}" />
              </div>
              <div class="grid gap-2">
                <label for="username" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Last Username Change</label>
                <input id="username" disabled class={inputClass} value="{data.security.oldUsername} → {data.security.newUsername}" />
              </div>
              <div class="grid gap-2">
                <label for="location" class="text-xs font-medium text-muted-foreground uppercase tracking-tight">Logged Location</label>
                <input id="location" disabled class={inputClass} value="{data.security.location}" />
              </div>
            </div>
          </div>

          <div class="space-y-4">
            <div class="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-muted-foreground border-b border-dashed border-border pb-2">
              <Clock class="h-3 w-3" />
              <span>Login History ({data.security.logins} Total)</span>
            </div>
            <div class="flex flex-col">
              {#each data.security.platforms as platform (platform.name)}
                <div class="flex items-center justify-between py-2.5 group/row hover:bg-muted/50 px-2 -mx-2 rounded-lg transition-colors">
                  <span class="text-sm font-medium text-foreground">{platform.name}</span>
                  <span class="text-xs text-muted-foreground font-mono">{platform.count} logins</span>
                </div>
              {/each}
            </div>
          </div>
        </div>
      {/if}

    </section>
  {/if}
</main>
