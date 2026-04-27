/**
 * World War Online - Server Logic (Simulated)
 * هذا الملف يمثل منطق السيرفر المحاكي في المتصفح
 * في بيئة حقيقية يمكن تشغيله على Node.js + Socket.io
 */

class GameServer {
  constructor() {
    this.players = {};
    this.alliances = {};
    this.wars = {};
    this.chatMessages = [];
    this.globalEvents = [];
    this.tick = 0;
    this.listeners = {};
  }

  // تسجيل الأحداث
  on(event, callback) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(callback);
  }

  emit(event, data) {
    if (this.listeners[event]) {
      this.listeners[event].forEach(cb => cb(data));
    }
  }

  // إنشاء لاعب جديد
  createPlayer(name, countryName, flag, region) {
    const id = 'player_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    const player = {
      id,
      name,
      countryName,
      flag,
      region,
      resources: { gold: 5000, oil: 3000, iron: 2000, food: 4000, tech: 1000 },
      military: { infantry: 50, tank: 5, jet: 2, warship: 1, missile: 0, artillery: 10, submarine: 0, bomber: 0, helicopter: 3, nuclear: 0 },
      power: 0,
      rank: 'مبتدئ',
      allianceId: null,
      wars: [],
      territories: [region],
      online: true,
      joinedAt: Date.now(),
      messages: 0,
      attacks: 0,
      wins: 0,
      losses: 0
    };
    player.power = this.calculatePower(player);
    this.players[id] = player;
    this.emit('playerJoined', player);
    return player;
  }

  calculatePower(player) {
    const m = player.military;
    return (
      (m.infantry || 0) * 10 +
      (m.tank || 0) * 40 +
      (m.jet || 0) * 80 +
      (m.warship || 0) * 60 +
      (m.missile || 0) * 200 +
      (m.artillery || 0) * 35 +
      (m.submarine || 0) * 90 +
      (m.bomber || 0) * 120 +
      (m.helicopter || 0) * 55 +
      (m.nuclear || 0) * 999
    );
  }

  updatePower(playerId) {
    if (this.players[playerId]) {
      this.players[playerId].power = this.calculatePower(this.players[playerId]);
    }
  }

  getRank(power) {
    if (power < 1000) return 'مبتدئ 🔰';
    if (power < 5000) return 'قوة صاعدة ⭐';
    if (power < 15000) return 'قوة إقليمية 🌟';
    if (power < 50000) return 'قوة عظمى 💫';
    return 'إمبراطورية 👑';
  }

  // إنشاء تحالف
  createAlliance(leaderId, allianceName) {
    const id = 'alliance_' + Date.now();
    const alliance = {
      id,
      name: allianceName,
      leaderId,
      members: [leaderId],
      power: 0,
      createdAt: Date.now(),
      wars: []
    };
    this.alliances[id] = alliance;
    this.players[leaderId].allianceId = id;
    this.emit('allianceCreated', alliance);
    return alliance;
  }

  joinAlliance(playerId, allianceId) {
    if (!this.alliances[allianceId]) return false;
    if (this.players[playerId].allianceId) return false;
    this.alliances[allianceId].members.push(playerId);
    this.players[playerId].allianceId = allianceId;
    this.emit('playerJoinedAlliance', { playerId, allianceId });
    return true;
  }

  leaveAlliance(playerId) {
    const player = this.players[playerId];
    if (!player || !player.allianceId) return false;
    const alliance = this.alliances[player.allianceId];
    if (alliance) {
      alliance.members = alliance.members.filter(m => m !== playerId);
      if (alliance.members.length === 0) {
        delete this.alliances[player.allianceId];
      }
    }
    player.allianceId = null;
    return true;
  }

  // شن حرب
  declareWar(attackerId, defenderId) {
    const attacker = this.players[attackerId];
    const defender = this.players[defenderId];
    if (!attacker || !defender) return null;
    if (attackerId === defenderId) return null;

    const warId = 'war_' + Date.now();
    const attackPower = attacker.power + (Math.random() * 500 - 250);
    const defensePower = defender.power + (Math.random() * 500 - 250);
    const attackerWins = attackPower > defensePower;

    const goldLoot = Math.floor(defender.resources.gold * 0.2);
    const oilLoot = Math.floor(defender.resources.oil * 0.15);

    const war = {
      id: warId,
      attackerId,
      defenderId,
      attackerName: attacker.countryName,
      defenderName: defender.countryName,
      attackPower: Math.floor(attackPower),
      defensePower: Math.floor(defensePower),
      winner: attackerWins ? attackerId : defenderId,
      loser: attackerWins ? defenderId : attackerId,
      loot: { gold: goldLoot, oil: oilLoot },
      timestamp: Date.now()
    };

    if (attackerWins) {
      attacker.resources.gold += goldLoot;
      attacker.resources.oil += oilLoot;
      defender.resources.gold = Math.max(0, defender.resources.gold - goldLoot);
      defender.resources.oil = Math.max(0, defender.resources.oil - oilLoot);
      attacker.wins = (attacker.wins || 0) + 1;
      defender.losses = (defender.losses || 0) + 1;
    } else {
      defender.wins = (defender.wins || 0) + 1;
      attacker.losses = (attacker.losses || 0) + 1;
    }

    attacker.attacks = (attacker.attacks || 0) + 1;
    this.wars[warId] = war;
    this.emit('warDeclared', war);
    return war;
  }

  // شراء سلاح
  buyWeapon(playerId, weaponId, quantity) {
    const weaponMap = {
      'w1': { key: 'infantry', cost: 100 },
      'w2': { key: 'tank', cost: 500 },
      'w3': { key: 'jet', cost: 1200 },
      'w4': { key: 'warship', cost: 1000 },
      'w5': { key: 'missile', cost: 3000 },
      'w6': { key: 'artillery', cost: 400 },
      'w7': { key: 'submarine', cost: 2000 },
      'w8': { key: 'bomber', cost: 2500 },
      'w9': { key: 'helicopter', cost: 800 },
      'w10': { key: 'nuclear', cost: 50000 }
    };
    const weapon = weaponMap[weaponId];
    const player = this.players[playerId];
    if (!weapon || !player) return false;
    const totalCost = weapon.cost * quantity;
    if (player.resources.gold < totalCost) return false;
    player.resources.gold -= totalCost;
    player.military[weapon.key] = (player.military[weapon.key] || 0) + quantity;
    this.updatePower(playerId);
    return true;
  }

  // تحديث الموارد تلقائياً
  tick_update(playerId) {
    const player = this.players[playerId];
    if (!player) return;
    const income = { gold: 200, oil: 100, iron: 80, food: 150, tech: 50 };
    Object.keys(income).forEach(r => {
      player.resources[r] = (player.resources[r] || 0) + income[r];
    });
  }

  // رسالة دردشة
  sendMessage(playerId, message) {
    const player = this.players[playerId];
    if (!player) return null;
    const msg = {
      id: Date.now(),
      playerId,
      playerName: player.name,
      countryName: player.countryName,
      flag: player.flag,
      message,
      timestamp: Date.now()
    };
    this.chatMessages.unshift(msg);
    if (this.chatMessages.length > 50) this.chatMessages = this.chatMessages.slice(0, 50);
    this.emit('newMessage', msg);
    return msg;
  }

  getLeaderboard() {
    return Object.values(this.players)
      .sort((a, b) => b.power - a.power)
      .slice(0, 20)
      .map((p, i) => ({ ...p, rank: i + 1 }));
  }

  getAllPlayers() {
    return Object.values(this.players);
  }

  getAllAlliances() {
    return Object.values(this.alliances).map(a => ({
      ...a,
      totalPower: a.members.reduce((sum, mid) => {
        const p = this.players[mid];
        return sum + (p ? p.power : 0);
      }, 0),
      memberCount: a.members.length
    }));
  }

  getRecentWars() {
    return Object.values(this.wars)
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 20);
  }
}

window.GameServer = GameServer;
