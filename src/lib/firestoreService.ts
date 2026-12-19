import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { HEROES } from '../shared/cards.ts';
import { getActiveWeeklyExpansion, getIsoWeekKey } from '../shared/expansions.ts';
import {
  buildDailyQuests,
  computeRankFromMmr,
  getGuildLevelFromXp,
  getTodayDateKey,
} from '../shared/progression.ts';
import type {
  DailyQuest,
  DeckFormat,
  GuildLogEntry,
  GuildMember,
  GuildSummary,
  HeroClassId,
  MatchMode,
  MatchSummaryRecord,
  PlayerProfile,
  SavedDeck,
} from '../shared/types.ts';
import { db, handleFirestoreError, OperationType } from './firebase.ts';

function sanitizeDisplayName(raw: string | null | undefined): string {
  const cleaned = (raw || 'Sky Captain').trim().slice(0, 40);
  return cleaned.length > 0 ? cleaned : 'Sky Captain';
}

export async function ensureUserProfile(user: User): Promise<PlayerProfile> {
  const profilePath = `profiles/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'profiles', user.uid));
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: String(data.uid),
        displayName: String(data.displayName),
        favoriteHeroId: data.favoriteHeroId as HeroClassId,
        mmr: Number(data.mmr ?? 1000),
        rankTier: data.rankTier,
        rankDivision: Number(data.rankDivision ?? 5),
        stars: Number(data.stars ?? 0),
        wins: Number(data.wins ?? 0),
        losses: Number(data.losses ?? 0),
        winStreak: Number(data.winStreak ?? 0),
        gold: Number(data.gold ?? 250),
        dust: Number(data.dust ?? 120),
        guildId: String(data.guildId ?? ''),
      };
    }

    const rank = computeRankFromMmr(1000);
    const displayName = sanitizeDisplayName(user.displayName || user.email?.split('@')[0]);
    const payload = {
      uid: user.uid,
      displayName,
      favoriteHeroId: 'stardust' as HeroClassId,
      mmr: 1000,
      rankTier: rank.tier,
      rankDivision: rank.division,
      stars: rank.stars,
      wins: 0,
      losses: 0,
      winStreak: 0,
      gold: 250,
      dust: 120,
      guildId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const batch = writeBatch(db);
    batch.set(doc(db, 'profiles', user.uid), payload);
    batch.set(doc(db, 'profiles', user.uid, 'private', 'account'), {
      uid: user.uid,
      email: (user.email || '').slice(0, 120),
      soundEnabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      uid: payload.uid,
      displayName: payload.displayName,
      favoriteHeroId: payload.favoriteHeroId,
      mmr: payload.mmr,
      rankTier: payload.rankTier,
      rankDivision: payload.rankDivision,
      stars: payload.stars,
      wins: 0,
      losses: 0,
      winStreak: 0,
      gold: payload.gold,
      dust: payload.dust,
      guildId: '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

export async function updateProfileIdentity(
  uid: string,
  displayName: string,
  favoriteHeroId: HeroClassId,
): Promise<void> {
  const path = `profiles/${uid}`;
  try {
    await updateDoc(doc(db, 'profiles', uid), {
      displayName: sanitizeDisplayName(displayName),
      favoriteHeroId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadLeaderboard(): Promise<PlayerProfile[]> {
  try {
    const q = query(
      collection(db, 'profiles'),
      where('mmr', '>=', 0),
      orderBy('mmr', 'desc'),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid),
        displayName: String(data.displayName),
        favoriteHeroId: data.favoriteHeroId as HeroClassId,
        mmr: Number(data.mmr ?? 1000),
        rankTier: data.rankTier,
        rankDivision: Number(data.rankDivision ?? 5),
        stars: Number(data.stars ?? 0),
        wins: Number(data.wins ?? 0),
        losses: Number(data.losses ?? 0),
        winStreak: Number(data.winStreak ?? 0),
        gold: Number(data.gold ?? 0),
        dust: Number(data.dust ?? 0),
        guildId: String(data.guildId ?? ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'profiles');
  }
}

export async function loadUserDecks(uid: string): Promise<SavedDeck[]> {
  try {
    const q = query(collection(db, 'decks'), where('ownerId', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId),
        name: String(data.name),
        heroClass: data.heroClass as HeroClassId,
        cardIds: Array.isArray(data.cardIds) ? data.cardIds.map(String) : [],
        format: (data.format || 'Standard') as DeckFormat,
        wins: Number(data.wins ?? 0),
        losses: Number(data.losses ?? 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'decks');
  }
}

export async function saveDeck(
  uid: string,
  deck: { id?: string; name: string; heroClass: HeroClassId; cardIds: string[]; format: DeckFormat },
): Promise<SavedDeck> {
  const safeName = deck.name.trim().slice(0, 40) || `${HEROES[deck.heroClass].name} Squad`;
  const safeCards = deck.cardIds.slice(0, 20);
  const id = deck.id || `deck_${uid.slice(0, 8)}_${Date.now().toString(36)}`;
  const path = `decks/${id}`;
  try {
    if (deck.id) {
      await updateDoc(doc(db, 'decks', id), {
        name: safeName,
        cardIds: safeCards,
        format: deck.format,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'decks', id), {
        ownerId: uid,
        name: safeName,
        heroClass: deck.heroClass,
        cardIds: safeCards,
        format: deck.format,
        wins: 0,
        losses: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      id,
      ownerId: uid,
      name: safeName,
      heroClass: deck.heroClass,
      cardIds: safeCards,
      format: deck.format,
      wins: 0,
      losses: 0,
    };
  } catch (error) {
    handleFirestoreError(error, deck.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteDeckById(deckId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'decks', deckId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `decks/${deckId}`);
  }
}

export async function loadOrCreateDailyQuests(uid: string): Promise<DailyQuest[]> {
  const dateKey = getTodayDateKey();
  try {
    const q = query(
      collection(db, 'quests'),
      where('ownerId', '==', uid),
      where('dateKey', '==', dateKey),
      limit(10),
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId),
          questKey: String(data.questKey),
          title: String(data.title),
          description: String(data.description),
          target: Number(data.target),
          progress: Number(data.progress),
          rewardGold: Number(data.rewardGold),
          rewardGuildXp: Number(data.rewardGuildXp),
          claimed: Boolean(data.claimed),
          dateKey: String(data.dateKey),
        };
      });
    }

    const generated = buildDailyQuests(uid, dateKey);
    const batch = writeBatch(db);
    for (const quest of generated) {
      batch.set(doc(db, 'quests', quest.id), {
        ownerId: quest.ownerId,
        questKey: quest.questKey,
        title: quest.title,
        description: quest.description,
        target: quest.target,
        progress: quest.progress,
        rewardGold: quest.rewardGold,
        rewardGuildXp: quest.rewardGuildXp,
        claimed: false,
        dateKey: quest.dateKey,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return generated;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'quests');
  }
}

export async function claimQuestReward(
  uid: string,
  quest: DailyQuest,
  profile: PlayerProfile,
): Promise<{ profile: PlayerProfile; quest: DailyQuest }> {
  if (quest.claimed || quest.progress < quest.target) {
    return { profile, quest };
  }
  try {
    const newGold = Math.min(1000000, profile.gold + quest.rewardGold);
    const batch = writeBatch(db);
    batch.update(doc(db, 'quests', quest.id), {
      claimed: true,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'profiles', uid), {
      gold: newGold,
      dust: profile.dust,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    if (profile.guildId) {
      await contributeToGuild(
        profile.guildId,
        uid,
        profile.displayName,
        quest.rewardGuildXp,
        0,
        'quest_xp',
        `completed ${quest.title} (+${quest.rewardGuildXp} XP)`,
      );
    }

    return {
      profile: { ...profile, gold: newGold },
      quest: { ...quest, claimed: true },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `quests/${quest.id}`);
  }
}

export async function recordMatchResult(params: {
  profile: PlayerProfile;
  opponentName: string;
  mode: MatchMode;
  result: 'win' | 'loss' | 'draw';
  heroClass: HeroClassId;
  opponentClass: HeroClassId;
  turns: number;
  damageDealt: number;
  quests: DailyQuest[];
}): Promise<{ profile: PlayerProfile; mmrDelta: number; quests: DailyQuest[] }> {
  const { profile, mode, result } = params;
  const isRanked = mode === 'ranked';
  const streakBonus = result === 'win' ? Math.min(15, profile.winStreak * 5) : 0;
  const mmrDelta = isRanked
    ? result === 'win'
      ? 28 + streakBonus
      : result === 'loss'
        ? -20
        : 0
    : 0;

  const newMmr = Math.max(0, Math.min(5000, profile.mmr + mmrDelta));
  const rank = computeRankFromMmr(newMmr);
  const newWins = profile.wins + (result === 'win' ? 1 : 0);
  const newLosses = profile.losses + (result === 'loss' ? 1 : 0);
  const newStreak = isRanked ? (result === 'win' ? profile.winStreak + 1 : 0) : profile.winStreak;
  const goldGain = result === 'win' ? 35 : 10;
  const newGold = Math.min(1000000, profile.gold + goldGain);

  const matchId = `m_${profile.uid.slice(0, 6)}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'profiles', profile.uid), {
      mmr: newMmr,
      rankTier: rank.tier,
      rankDivision: rank.division,
      stars: rank.stars,
      wins: newWins,
      losses: newLosses,
      winStreak: newStreak,
      gold: newGold,
      dust: profile.dust,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'matches', matchId), {
      playerId: profile.uid,
      opponentName: params.opponentName.slice(0, 40),
      mode,
      result,
      heroClass: params.heroClass,
      opponentClass: params.opponentClass,
      turns: Math.max(1, Math.min(60, params.turns)),
      mmrDelta: Math.max(-100, Math.min(100, mmrDelta)),
      expansionWeek: getIsoWeekKey(),
      createdAt: serverTimestamp(),
    });

    const updatedQuests: DailyQuest[] = [];
    for (const q of params.quests) {
      let nextProgress = q.progress;
      if (!q.claimed) {
        if (q.questKey === 'play_matches') nextProgress += 1;
        if (q.questKey === 'win_ranked' && result === 'win' && (mode === 'ranked' || mode === 'multiplayer')) {
          nextProgress += 1;
        }
        if (q.questKey === 'deal_raid_damage' && params.damageDealt > 0) {
          nextProgress += Math.round(params.damageDealt);
        }
        nextProgress = Math.min(q.target, nextProgress);
        if (nextProgress !== q.progress) {
          batch.update(doc(db, 'quests', q.id), {
            progress: nextProgress,
            updatedAt: serverTimestamp(),
          });
        }
      }
      updatedQuests.push({ ...q, progress: nextProgress });
    }

    await batch.commit();

    if (profile.guildId && ((mode === 'raid' && params.damageDealt > 0) || result === 'win')) {
      const dmg = mode === 'raid' ? Math.max(0, Math.min(400, Math.round(params.damageDealt))) : 0;
      await contributeToGuild(
        profile.guildId,
        profile.uid,
        profile.displayName,
        result === 'win' ? 40 : 15,
        dmg,
        dmg > 0 ? 'raid_hit' : 'quest_xp',
        dmg > 0
          ? `struck the raid boss for ${dmg} damage`
          : `won a ${mode} duel (+40 Guild XP)`,
      );
    }

    return {
      profile: {
        ...profile,
        mmr: newMmr,
        rankTier: rank.tier,
        rankDivision: rank.division,
        stars: rank.stars,
        wins: newWins,
        losses: newLosses,
        winStreak: newStreak,
        gold: newGold,
      },
      mmrDelta,
      quests: updatedQuests,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'matches');
  }
}

export async function loadRecentMatches(uid: string): Promise<MatchSummaryRecord[]> {
  try {
    const q = query(
      collection(db, 'matches'),
      where('playerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(10),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        playerId: String(data.playerId),
        opponentName: String(data.opponentName),
        mode: data.mode as MatchMode,
        result: data.result as 'win' | 'loss' | 'draw',
        heroClass: data.heroClass as HeroClassId,
        opponentClass: data.opponentClass as HeroClassId,
        turns: Number(data.turns ?? 1),
        mmrDelta: Number(data.mmrDelta ?? 0),
        expansionWeek: String(data.expansionWeek ?? ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'matches');
  }
}

export async function listGuilds(): Promise<GuildSummary[]> {
  try {
    const q = query(collection(db, 'guilds'), where('memberCount', '>=', 1), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name),
        tag: String(data.tag),
        motto: String(data.motto ?? ''),
        leaderId: String(data.leaderId),
        memberCount: Number(data.memberCount ?? 1),
        level: Number(data.level ?? 1),
        xp: Number(data.xp ?? 0),
        raidBossName: String(data.raidBossName ?? 'Baron Zeppelin'),
        raidBossHp: Number(data.raidBossHp ?? 1000),
        raidBossMaxHp: Number(data.raidBossMaxHp ?? 1000),
        weeklyKey: String(data.weeklyKey ?? getIsoWeekKey()),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'guilds');
  }
}

export async function loadGuildDetails(
  guildId: string,
): Promise<{ guild: GuildSummary | null; members: GuildMember[]; logs: GuildLogEntry[] }> {
  try {
    const [gSnap, mSnap, lSnap] = await Promise.all([
      getDoc(doc(db, 'guilds', guildId)),
      getDocs(query(collection(db, 'guilds', guildId, 'members'), limit(30))),
      getDocs(query(collection(db, 'guilds', guildId, 'logs'), where('guildId', '==', guildId), orderBy('createdAt', 'desc'), limit(20))),
    ]);

    if (!gSnap.exists()) return { guild: null, members: [], logs: [] };
    const gd = gSnap.data();
    const guild: GuildSummary = {
      id: gSnap.id,
      name: String(gd.name),
      tag: String(gd.tag),
      motto: String(gd.motto ?? ''),
      leaderId: String(gd.leaderId),
      memberCount: Number(gd.memberCount ?? 1),
      level: Number(gd.level ?? 1),
      xp: Number(gd.xp ?? 0),
      raidBossName: String(gd.raidBossName ?? 'Baron Zeppelin'),
      raidBossHp: Number(gd.raidBossHp ?? 1000),
      raidBossMaxHp: Number(gd.raidBossMaxHp ?? 1000),
      weeklyKey: String(gd.weeklyKey ?? getIsoWeekKey()),
    };

    const members: GuildMember[] = mSnap.docs.map((d) => {
      const m = d.data();
      return {
        uid: String(m.uid),
        displayName: String(m.displayName),
        role: m.role as 'leader' | 'officer' | 'member',
        contribution: Number(m.contribution ?? 0),
        raidDamage: Number(m.raidDamage ?? 0),
      };
    }).sort((a, b) => b.raidDamage - a.raidDamage);

    const logs: GuildLogEntry[] = lSnap.docs.map((d) => {
      const l = d.data();
      return {
        id: d.id,
        guildId: String(l.guildId),
        actorId: String(l.actorId),
        actorName: String(l.actorName),
        actionType: l.actionType as GuildLogEntry['actionType'],
        message: String(l.message),
        damage: Number(l.damage ?? 0),
        createdAtMs: l.createdAt?.toMillis?.() ?? Date.now(),
      };
    });

    return { guild, members, logs };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `guilds/${guildId}`);
  }
}

export async function createGuild(params: {
  profile: PlayerProfile;
  name: string;
  tag: string;
  motto: string;
}): Promise<GuildSummary> {
  const guildId = `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const activeExp = getActiveWeeklyExpansion();
  const safeName = params.name.trim().slice(0, 36) || 'Brass Brigade';
  const safeTag = params.tag.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'IRON';
  const safeMotto = params.motto.trim().slice(0, 120);
  const weeklyKey = getIsoWeekKey();
  try {
    await setDoc(doc(db, 'guilds', guildId), {
      name: safeName,
      tag: safeTag,
      motto: safeMotto,
      leaderId: params.profile.uid,
      memberCount: 1,
      level: 1,
      xp: 0,
      raidBossName: activeExp.bossName,
      raidBossHp: 1200,
      raidBossMaxHp: 1200,
      weeklyKey,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'guilds', guildId, 'members', params.profile.uid), {
      uid: params.profile.uid,
      displayName: params.profile.displayName,
      role: 'leader',
      contribution: 0,
      raidDamage: 0,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'profiles', params.profile.uid), {
      guildId,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'guilds', guildId, 'logs', `log_${Date.now().toString(36)}`), {
      guildId,
      actorId: params.profile.uid,
      actorName: params.profile.displayName,
      actionType: 'create',
      message: `founded [${safeTag}] ${safeName}`,
      damage: 0,
      createdAt: serverTimestamp(),
    });

    return {
      id: guildId,
      name: safeName,
      tag: safeTag,
      motto: safeMotto,
      leaderId: params.profile.uid,
      memberCount: 1,
      level: 1,
      xp: 0,
      raidBossName: activeExp.bossName,
      raidBossHp: 1200,
      raidBossMaxHp: 1200,
      weeklyKey,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `guilds/${guildId}`);
  }
}

export async function joinGuild(guild: GuildSummary, profile: PlayerProfile): Promise<void> {
  if (guild.memberCount >= 50) {
    throw new Error('This guild is already full (50/50 members).');
  }
  try {
    const gSnap = await getDoc(doc(db, 'guilds', guild.id));
    if (!gSnap.exists()) throw new Error('Guild no longer exists.');
    const liveCount = Number(gSnap.data().memberCount ?? guild.memberCount);
    if (liveCount >= 50) throw new Error('This guild is already full (50/50 members).');

    await updateDoc(doc(db, 'guilds', guild.id), {
      memberCount: liveCount + 1,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'guilds', guild.id, 'members', profile.uid), {
      uid: profile.uid,
      displayName: profile.displayName,
      role: gSnap.data().leaderId === profile.uid ? 'leader' : 'member',
      contribution: 0,
      raidDamage: 0,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'profiles', profile.uid), {
      guildId: guild.id,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'guilds', guild.id, 'logs', `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`), {
      guildId: guild.id,
      actorId: profile.uid,
      actorName: profile.displayName,
      actionType: 'join',
      message: `joined the squad`,
      damage: 0,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `guilds/${guild.id}`);
  }
}

export async function leaveGuild(guild: GuildSummary, profile: PlayerProfile): Promise<void> {
  try {
    await deleteDoc(doc(db, 'guilds', guild.id, 'members', profile.uid));
    if (guild.memberCount <= 1 && guild.leaderId === profile.uid) {
      await deleteDoc(doc(db, 'guilds', guild.id));
    } else if (guild.memberCount > 1) {
      await updateDoc(doc(db, 'guilds', guild.id), {
        memberCount: Math.max(1, guild.memberCount - 1),
        updatedAt: serverTimestamp(),
      });
    }
    await updateDoc(doc(db, 'profiles', profile.uid), {
      guildId: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `guilds/${guild.id}`);
  }
}

export async function contributeToGuild(
  guildId: string,
  uid: string,
  displayName: string,
  xpGain: number,
  raidDamage: number,
  actionType: GuildLogEntry['actionType'],
  message: string,
): Promise<void> {
  try {
    const gSnap = await getDoc(doc(db, 'guilds', guildId));
    const mSnap = await getDoc(doc(db, 'guilds', guildId, 'members', uid));
    if (!gSnap.exists() || !mSnap.exists()) return;

    const gData = gSnap.data();
    const mData = mSnap.data();
    const nextXp = Number(gData.xp ?? 0) + xpGain;
    const nextLevel = getGuildLevelFromXp(nextXp);
    const activeExp = getActiveWeeklyExpansion();
    const weeklyKey = getIsoWeekKey();
    const resetBoss = gData.weeklyKey !== weeklyKey;
    const baseMax = resetBoss ? 1200 : Number(gData.raidBossMaxHp ?? 1200);
    const baseHp = resetBoss ? baseMax : Number(gData.raidBossHp ?? 1200);
    const nextHp = Math.max(0, baseHp - raidDamage);

    await updateDoc(doc(db, 'guilds', guildId), {
      xp: nextXp,
      level: nextLevel,
      raidBossHp: nextHp,
      raidBossMaxHp: baseMax,
      raidBossName: resetBoss ? activeExp.bossName : String(gData.raidBossName),
      weeklyKey,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'guilds', guildId, 'members', uid), {
      contribution: Number(mData.contribution ?? 0) + xpGain,
      raidDamage: Number(mData.raidDamage ?? 0) + raidDamage,
      displayName: sanitizeDisplayName(displayName),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'guilds', guildId, 'logs', `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`), {
      guildId,
      actorId: uid,
      actorName: sanitizeDisplayName(displayName),
      actionType,
      message: message.slice(0, 140),
      damage: Math.max(0, Math.min(500, raidDamage)),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `guilds/${guildId}`);
  }
}
