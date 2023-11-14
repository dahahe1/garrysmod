// Adapt the installed game's own Angular menu controllers and templates.
// The actual map picker, Workshop tiles and server rows remain the game's UI.
(() => {
  const port = parent.gmodPort;
  if (!port || !window.App || !window.WorkshopFiles) return;
  const style = document.createElement("style");
  style.textContent = `
    .control:has(#ServerSettings_sv_lan),.control:has(#ServerSettings_p2p_enabled),.control:has(#p2p_friendsonly){display:none!important}
    .port-workshop-tools{margin:0 10px 8px}.port-workshop-tools input{width:320px;max-width:60%;padding:4px}
    .port-workshop-tools button,.server_browser .options button{padding:3px 8px;border:1px solid #999;border-radius:0}
    .port-workshop-tools [role=status]{min-height:16px;margin:5px 0}
    .ugc_content:has(.port-workshop-tools) workshopcontainer{top:126px}
    .server_browser .options select,.server_browser .options input#port-room-code{width:100%;box-sizing:border-box;margin:4px 0}
    gamesettings select#port-host-region{width:100%;padding:4px}
    .server_browser .options li:has(a[ng-click="SwitchType( 'lan' )"]),.server_browser .options li:has(a[ng-click*="OpenServerBrowser"]),.server_browser .add_fav_server{display:none}
  `;
  document.head.append(style);
  const digest = scope => { if (!scope.$$destroyed) scope.$evalAsync(); };
  const installed = new Map();
  let addonScope = null;
  async function refreshInstalled() {
    const items = await port.installed();
    installed.clear();
    for (const item of items) if (!item.removed) installed.set(item.id, item);
    if (window.subscriptions) {
      for (const [id, item] of installed) subscriptions.Files[id] = { wsid: id, mounted: item.enabled, title: item.title };
    }
    return items.filter(item => !item.removed);
  }
  const needApply = scope => {
    scope.PortNeedsApply = true;
    scope.PortMessage = "Apply changes to load the updated addons.";
    digest(scope);
  };
  const methods = Subscriptions.prototype;
  const originalContains = methods.Contains, originalGetAll = methods.GetAll, originalUpdate = methods.Update;
  methods.Contains = function(id) { return installed.has(String(id)) || originalContains.call(this, id); };
  methods.Enabled = function(id) { return installed.has(String(id)) ? installed.get(String(id)).enabled : Boolean(this.Files[String(id)]?.mounted); };
  methods.GetAll = function() {
    const result = { ...originalGetAll.call(this) };
    for (const [id, item] of installed) result[id] = { wsid: id, mounted: item.enabled, title: item.title };
    return result;
  };
  methods.GetCount = function() { return Object.keys(this.GetAll()).length; };
  methods.Update = function(data) {
    originalUpdate.call(this, data);
    for (const [id, item] of installed) this.Files[id] = { wsid: id, mounted: item.enabled, title: item.title };
  };
  methods.Subscribe = async function(id) {
    if (!addonScope || addonScope.$$destroyed) return;
    const scope = addonScope;
    try {
      scope.PortMessage = "Downloading from Steam Workshop…"; digest(scope);
      await port.download(String(id), text => { scope.PortMessage = text; digest(scope); });
      await refreshInstalled(); needApply(scope); scope.RefreshCurrentView();
    } catch (error) { scope.PortMessage = error.message; digest(scope); }
  };
  methods.Unsubscribe = async function(id) {
    port.removeAddon(String(id)); installed.delete(String(id)); delete this.Files[String(id)];
    await refreshInstalled();
    if (addonScope && !addonScope.$$destroyed) { needApply(addonScope); addonScope.RefreshCurrentView(); }
  };
  methods.SetShouldMountAddon = function(id, enabled) {
    port.setAddonEnabled(String(id), enabled);
    if (installed.has(String(id))) installed.get(String(id)).enabled = Boolean(enabled);
    if (this.Files[String(id)]) this.Files[String(id)].mounted = Boolean(enabled);
    if (addonScope) needApply(addonScope);
  };
  methods.ApplyChanges = function() { if (addonScope) needApply(addonScope); };

  const workshopInit = WorkshopFiles.prototype.Init;
  WorkshopFiles.prototype.Init = function(namespace, scope, root) {
    workshopInit.call(this, namespace, scope, root);
    if (namespace !== "addon") return;
    addonScope = scope;
    const files = this;
    let sequence = 0;
    scope.PortMessage = "";
    scope.PortApply = () => port.applyAddons();
    scope.PortSearchNow = () => scope.SwitchWithTag("trending", 0, scope.Tagged || "Addon");
    scope.SwitchWithTag = async (category, offset = 0, tag = "", map = "") => {
      const request = ++sequence;
      scope.Category = category; scope.Tagged = tag; scope.MapName = map; scope.Offset = offset;
      scope.Loading = true; scope.TotalResults = 0; scope.NumResults = 0;
      files.RefreshDimensions(); digest(scope);
      try {
        const local = await refreshInstalled();
        let result;
        const query = scope.PortQuery || scope.SubscriptionSearchText || "";
        if (["subscribed", "downloaded_ugc"].includes(category)) {
          let rows = await Promise.all(local.map(async item => {
            try { return { ...item, ...await port.details(item.id) }; }
            catch { return { ...item, title: "Workshop " + item.id, description: "Downloaded addon", ownername: "", children: [] }; }
          }));
          rows = rows.filter(item => !query || (item.title + " " + item.id).toLowerCase().includes(query.toLowerCase()));
          if (tag && tag.toLowerCase() !== "addon") rows = rows.filter(item => (item.tags || []).some(value => value.toLowerCase() === tag.toLowerCase()));
          if (scope.FilterEnabledOnly) rows = rows.filter(item => item.enabled);
          if (scope.FilterDisabledOnly) rows = rows.filter(item => !item.enabled);
          const slice = rows.slice(offset, offset + scope.PerPage);
          result = { total: rows.length, items: slice };
        } else {
          result = await port.catalog({ category, q: query, tag, page: Math.floor(offset / scope.PerPage) + 1, count: scope.PerPage });
        }
        if (request !== sequence || scope.$$destroyed) return;
        files.ReceiveIndex({ totalresults: result.total, numresults: result.items.length,
          results: result.items.map(item => item.id) });
        for (const item of result.items) {
          files.ReceiveFileInfo(item.id, { ...item, up: 0, down: 0, children: item.children || [] });
          if (item.preview) files.ReceiveImage(item.id, "/__gmod/workshop/image?id=" + item.id);
        }
        scope.Loading = false; digest(scope);
      } catch (error) {
        if (request !== sequence || scope.$$destroyed) return;
        scope.Loading = false; scope.Files = []; scope.TotalResults = 0; scope.NumResults = 0;
        scope.PortMessage = error.message; digest(scope);
      }
    };
    // An automatically restored page can initialize while the engine's HTML
    // frame is still hidden. Recalculate the native grid once it has a size.
    let resizeTimer;
    const observer = new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (scope.$$destroyed) return;
        const container = document.querySelector("workshopcontainer");
        if (!container?.getBoundingClientRect().width) return;
        const previous = scope.PerPage;
        files.RefreshDimensions();
        if (previous !== scope.PerPage) scope.RefreshCurrentView();
        else digest(scope);
      }, 50);
    });
    scope.$evalAsync(() => {
      const container = document.querySelector("workshopcontainer");
      if (container) observer.observe(container);
    });
    scope.$on("$destroy", () => {
      sequence++; observer.disconnect(); clearTimeout(resizeTimer);
      if (addonScope === scope) addonScope = null;
    });
  };

  const addonsController = window.ControllerAddons;
  window.ControllerAddons = function($scope, $element, $rootScope, $location) {
    addonsController($scope, $element, $rootScope, $location);
    $scope.CategoriesSecondary = ["downloaded_ugc"];
    $scope.OpenWorkshop = () => $scope.SwitchWithTag("trending", 0, "Addon");
  };

  const newGame = window.ControllerNewGame;
  window.ControllerNewGame = function($scope, $element, $rootScope, $location, $filter) {
    newGame($scope, $element, $rootScope, $location, $filter);
    const originalStart = $scope.StartGame;
    $scope.Players = $scope.Players.filter(player => player.num <= 16);
    $scope.PortRegion = localStorage.getItem("gmod.region") || "us";
    $scope.PortMessage = port.initialMessage;
    $scope.StartGame = async () => {
      if (Number($rootScope.MaxPlayers) <= 1) { originalStart(); return; }
      try {
        $scope.PortMessage = "Starting multiplayer…"; digest($scope);
        localStorage.setItem("gmod.region", $scope.PortRegion);
        await port.host({ map: $rootScope.Map, maxPlayers: Number($rootScope.MaxPlayers), region: $scope.PortRegion,
          hostname: $scope.ServerSettings.hostname, gamemode: $rootScope.Gamemode || "sandbox" });
      } catch (error) { $scope.PortMessage = error.message; digest($scope); }
    };
  };

  const servers = window.ControllerServers;
  window.ControllerServers = function($scope, $element, $rootScope, $location) {
    servers($scope, $element, $rootScope, $location);
    $scope.PortRegion = port.invite.region || localStorage.getItem("gmod.region") || "us";
    $scope.PortRoom = port.invite.room || "";
    const savedSet = key => {
      try { return new Set(JSON.parse(localStorage.getItem(key)) || []); }
      catch { return new Set(); }
    };
    const favorites = savedSet("gmod.favoriteRooms"), history = savedSet("gmod.roomHistory");
    const rememberJoin = (room, region) => {
      history.add("photon:" + region + ":" + room);
      localStorage.setItem("gmod.roomHistory", JSON.stringify([...history].slice(-128)));
      port.join(room, region);
    };
    let stopped = false, refreshing = false;
    const showRooms = async () => {
      if (stopped || refreshing || $scope.$$destroyed) return;
      refreshing = true;
      try {
        const rooms = await port.rooms($scope.PortRegion);
        if (stopped || $scope.$$destroyed) return;
        const type = $rootScope.ServerType || "internet";
        RequestNum[type] = (RequestNum[type] || 0) + 1;
        const previous = $rootScope.CurrentGamemode?.name;
        ServerTypes[type] = { gamemodes: {}, list: [] };
        $rootScope.Gamemodes = ServerTypes[type].gamemodes; $rootScope.GamemodeList = ServerTypes[type].list;
        $rootScope.ServerCount[type] = 0; $rootScope.CurrentGamemode = null;
        let count = 0;
        for (const room of rooms) {
          const address = "photon:" + room.region + ":" + room.code;
          if (type === "favorite" && !favorites.has(address) || type === "history" && !history.has(address)) continue;
          count++;
          const gamemodeTitle = window.gScope?.Gamemodes?.find(item => item.name === room.gamemode)?.title
            || (room.gamemode === "sandbox" ? "Sandbox" : room.gamemode);
          AddServer(type, RequestNum[type], 0, room.name, "[L] " + gamemodeTitle, room.map, room.players,
            room.maxPlayers, 0, "0", 0, address, room.gamemode, "", true, GMOD_VERSION_INT, String(favorites.has(address)), "", "none");
        }
        if (previous && $rootScope.Gamemodes[previous]) $rootScope.CurrentGamemode = $rootScope.Gamemodes[previous];
        $rootScope.Refreshing[type] = "false";
        $scope.PortMessage = port.initialMessage || (count ? "" : "No servers in this list for this region.");
        digest($rootScope);
      } catch (error) { $scope.PortMessage = error.message; digest($scope); }
      finally { refreshing = false; }
    };
    $scope.Refresh = () => { stopped = false; showRooms(); };
    $scope.DoStopRefresh = () => { stopped = true; };
    const switchType = $scope.SwitchType;
    $scope.SwitchType = type => { switchType(type); $scope.Refresh(); };
    $scope.ToggleFavorite = server => {
      server.favorite = !server.favorite;
      server.favorite ? favorites.add(server.address) : favorites.delete(server.address);
      localStorage.setItem("gmod.favoriteRooms", JSON.stringify([...favorites]));
    };
    $scope.PortJoin = () => {
      const room = String($scope.PortRoom).trim().toUpperCase();
      if (!/^[A-Z0-9-]{3,48}$/.test(room)) { $scope.PortMessage = "Enter a valid room code."; digest($scope); return; }
      rememberJoin(room, $scope.PortRegion);
    };
    $scope.JoinServer = server => {
      const match = /^photon:([a-z]+):([A-Z0-9-]+)$/.exec(server.address);
      if (match) rememberJoin(match[2], match[1]);
    };
    $rootScope.JoinServer = $scope.JoinServer;
    $scope.SelectServer = server => {
      if ($rootScope.CurrentGamemode) $rootScope.CurrentGamemode.Selected = server;
      $scope.JoinIfHasSlot = false;
    };
    const stopWatching = port.watchRooms(showRooms);
    $scope.$on("$destroy", () => { stopped = true; stopWatching(); port.closeLobby(); });
    showRooms();
  };
  document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => { port.gameReady(window); }, 0);
  });
})();
