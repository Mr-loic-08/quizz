import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  Vibration,
  View,
} from 'react-native';
import Sound from 'react-native-sound';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import BrainLogo from './src/components/BrainLogo';
import PdfQuestionLab from './src/components/PdfQuestionLab';
import { COLORS } from './src/theme/colors';
import { SectionHeader } from './src/components/ui/SectionHeader';
import { StatPill } from './src/components/ui/StatPill';
import { ToggleChip } from './src/components/ui/ToggleChip';
import { SettingLine } from './src/components/ui/SettingLine';
import { ActionButton } from './src/components/ui/ActionButton';

const TEAM_KEYS = ['bleu', 'rouge', 'jaune', 'blanc'] as const;
type TeamKey = (typeof TEAM_KEYS)[number];
type Side = 'left' | 'right';
type Phase = 'idle' | 'question' | 'answer' | 'auctionBid' | 'auctionAnswer' | 'result';
type MatchType = 'discussion' | 'enchere';

type BracketMatch = {
  left: TeamKey;
  right: TeamKey;
  winner: TeamKey | null;
};

type Tournament = {
  semi1: BracketMatch;
  semi2: BracketMatch;
  final: BracketMatch;
  champion: TeamKey | null;
};

const TEAM_LABELS: Record<TeamKey, string> = {
  bleu: 'Bleu',
  rouge: 'Rouge',
  jaune: 'Jaune',
  blanc: 'Blanc',
};

const TEAM_COLORS: Record<TeamKey, string> = {
  bleu: COLORS.blue,
  rouge: COLORS.red,
  jaune: COLORS.yellow,
  blanc: '#f3f4ff',
};

const RANDOM_MATCHUPS: [TeamKey, TeamKey][] = [
  ['bleu', 'rouge'],
  ['jaune', 'blanc'],
];

function useSuspenseMusic(
  soundHolder: React.MutableRefObject<any>,
  enabled: boolean,
  mountedRef: React.MutableRefObject<boolean>,
) {
  useEffect(() => {
    Sound.setCategory?.('Playback');

    if (!soundHolder.current) {
      soundHolder.current = new Sound(
        require('./assets/audio/suspense.wav'),
        (error: unknown) => {
          if (error) {
            soundHolder.current = null;
            return;
          }
          if (!mountedRef.current) {
            return;
          }
          soundHolder.current?.setNumberOfLoops(-1);
          soundHolder.current?.setVolume(0.45);
          if (enabled) {
            soundHolder.current?.play((success: boolean) => {
              if (!success) {
                soundHolder.current?.stop();
              }
            });
          }
        },
      );
    } else if (enabled) {
      soundHolder.current.play();
    } else {
      soundHolder.current.stop();
    }

    return () => {
      if (!enabled && soundHolder.current) {
        soundHolder.current.stop();
      }
    };
  }, [enabled, mountedRef, soundHolder]);
}

function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <AppContent />
    </SafeAreaProvider>
  );
}

function AppContent() {
  const insets = useSafeAreaInsets();

  const [players, setPlayers] = useState<Record<TeamKey, number>>({
    bleu: 2,
    rouge: 2,
    jaune: 2,
    blanc: 2,
  });
  const [lives, setLives] = useState<Record<TeamKey, number>>({
    bleu: 2,
    rouge: 2,
    jaune: 2,
    blanc: 2,
  });
  const [mode, setMode] = useState<'host' | 'player'>('host');
  const [network, setNetwork] = useState<'local' | 'online'>('online');
  const [starter, setStarter] = useState<Side>('left');
  const [matchType, setMatchType] = useState<MatchType>('discussion');
  const [phase, setPhase] = useState<Phase>('idle');
  const [timer, setTimer] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [questionRejects, setQuestionRejects] = useState(0);
  const [answerRejects, setAnswerRejects] = useState(0);
  const [leftBid, setLeftBid] = useState(3);
  const [rightBid, setRightBid] = useState(2);
  const [musicOn, setMusicOn] = useState(true);
  const [hapticsOn, setHapticsOn] = useState(true);
  const [aiEndpoint, setAiEndpoint] = useState('http://10.0.2.2:3001/api/questions');
  const [pdfQuestions, setPdfQuestions] = useState<string[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState<string | null>(null);
  const [banner, setBanner] = useState(
    'Prêt pour une arène en ligne ou en réseau local.',
  );
  const [tournament, setTournament] = useState<Tournament | null>(null);

  const [matchupIndex, setMatchupIndex] = useState(0);
  const activeMatch = useMemo<[TeamKey, TeamKey]>(() => {
    if (!tournament) return RANDOM_MATCHUPS[matchupIndex % RANDOM_MATCHUPS.length];
    
    if (matchupIndex === 0) return [tournament.semi1.left, tournament.semi1.right];
    if (matchupIndex === 1) return [tournament.semi2.left, tournament.semi2.right];
    return [tournament.final.left, tournament.final.right];
  }, [tournament, matchupIndex]);

  const soundRef = useRef<any>(null);
  const mountedRef = useRef(true);

  const timerValue = useMemo(() => timer.toString().padStart(2, '0'), [timer]);
  const starterTeam = starter === 'left' ? activeMatch[0] : activeMatch[1];
  const responderTeam = starter === 'left' ? activeMatch[1] : activeMatch[0];
  const winnerByBid = leftBid === rightBid ? starter : leftBid > rightBid ? 'left' : 'right';
  const bidWinnerTeam = winnerByBid === 'left' ? activeMatch[0] : activeMatch[1];
  const currentMatchLabel = `${TEAM_LABELS[activeMatch[0]]} vs ${TEAM_LABELS[activeMatch[1]]}`;
  const judgeColor = '#06060a';

  const logoPulse = useRef(new Animated.Value(0)).current;
  const panelFloat = useRef(new Animated.Value(0)).current;
  const livePulse = useRef(new Animated.Value(0)).current;

  function pulse() {
    if (hapticsOn) {
      Vibration.vibrate(35);
    }
  }

  function pickAiQuestion() {
    if (pdfQuestions.length === 0) {
      setBanner('Aucune question IA disponible. Importe un PDF.');
      return;
    }
    const randomIndex = Math.floor(Math.random() * pdfQuestions.length);
    const question = pdfQuestions[randomIndex];
    setCurrentQuestion(question);
    setBanner('Nouvelle question IA sélectionnée.');
    pulse();
  }

  useEffect(() => {
    mountedRef.current = true;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(logoPulse, {
          toValue: 1,
          duration: 1800,
          useNativeDriver: true,
        }),
        Animated.timing(logoPulse, {
          toValue: 0,
          duration: 1800,
          useNativeDriver: true,
        }),
      ]),
    );
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(panelFloat, {
          toValue: 1,
          duration: 2400,
          useNativeDriver: true,
        }),
        Animated.timing(panelFloat, {
          toValue: 0,
          duration: 2400,
          useNativeDriver: true,
        }),
      ]),
    );
    const liveLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(livePulse, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(livePulse, {
          toValue: 0,
          duration: 900,
          useNativeDriver: true,
        }),
      ]),
    );

    loop.start();
    floatLoop.start();
    liveLoop.start();

    return () => {
      mountedRef.current = false;
      loop.stop();
      floatLoop.stop();
      liveLoop.stop();
    };
  }, [livePulse, logoPulse, panelFloat]);

  useEffect(() => {
    if (!timerRunning) {
      return;
    }

    if (timer <= 0) {
      setTimerRunning(false);
      return;
    }

    const id = setInterval(() => {
      setTimer(prev => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [timerRunning, timer]);

  useEffect(() => {
    if (!timerRunning || timer !== 0) {
      return;
    }

    setTimerRunning(false);

    if (phase === 'answer' || phase === 'auctionAnswer') {
      loseLife(responderTeam, 'Temps écoulé.');
    } else if (phase === 'auctionBid') {
      setPhase('auctionAnswer');
      setTimer(30);
      setTimerRunning(true);
      setBanner(`Enchère terminée: ${TEAM_LABELS[bidWinnerTeam]} passe à la réponse.`);
      pulse();
    }
  }, [bidWinnerTeam, phase, pulse, responderTeam, timer, timerRunning]);

  useSuspenseMusic(soundRef, musicOn && phase !== 'idle', mountedRef);

  function handleMatchWinner(winner: TeamKey) {
    if (!tournament) return;

    const nextTournament = { ...tournament };
    if (matchupIndex === 0) {
      nextTournament.semi1.winner = winner;
      nextTournament.final.left = winner;
    } else if (matchupIndex === 1) {
      nextTournament.semi2.winner = winner;
      nextTournament.final.right = winner;
    } else if (matchupIndex === 2) {
      nextTournament.final.winner = winner;
      nextTournament.champion = winner;
      setBanner(`FÉLICITATIONS ! ${TEAM_LABELS[winner]} est le CHAMPION !`);
    }

    setTournament(nextTournament);
  }

  function buildTournament() {
    return {
      semi1: { left: 'bleu' as TeamKey, right: 'rouge' as TeamKey, winner: null },
      semi2: { left: 'jaune' as TeamKey, right: 'blanc' as TeamKey, winner: null },
      final: { left: 'bleu' as TeamKey, right: 'jaune' as TeamKey, winner: null },
      champion: null,
    };
  }

  function simulateBracket() {
    const next = buildTournament();
    setTournament(next);
    setMatchupIndex(0);
    setBanner('Arbre généré. Prêt pour la première demi-finale !');
    pulse();
  }

  function bumpPlayers(team: TeamKey, delta: number) {
    setPlayers(current => {
      const next = Math.min(5, Math.max(2, current[team] + delta));
      return { ...current, [team]: next };
    });
  }

  function bumpLives(team: TeamKey, delta: number) {
    setLives(current => {
      const next = Math.min(5, Math.max(0, current[team] + delta));
      return { ...current, [team]: next };
    });
  }

  function startDuel() {
    const starterSide = Math.random() > 0.5 ? 'left' : 'right';
    setStarter(starterSide);
    setQuestionRejects(0);
    setAnswerRejects(0);
    setBanner(`Duel lancé. ${TEAM_LABELS[starterSide === 'left' ? activeMatch[0] : activeMatch[1]]} commence.`);
    setPhase('question');
    setTimer(0);
    setTimerRunning(false);
    pulse();
  }

  function nextMatchup() {
    setMatchupIndex(prev => (prev + 1) % 3);
    setPhase('idle');
    setTimer(0);
    setTimerRunning(false);
    setQuestionRejects(0);
    setAnswerRejects(0);
    setCurrentQuestion(null);
    setBanner('Match suivant prêt. Les vies sont réinitialisées.');
    setLives({
      bleu: 2,
      rouge: 2,
      jaune: 2,
      blanc: 2,
    });
    pulse();
  }

  function startTimer(seconds: number, nextPhase: Phase) {
    setPhase(nextPhase);
    setTimer(seconds);
    setTimerRunning(true);
  }

  function loseLife(team: TeamKey, reason: string) {
    setTimerRunning(false);
    setPhase('result');
    setTimer(0);
    
    setLives(current => {
      const nextLives = Math.max(0, current[team] - 1);
      const next = { ...current, [team]: nextLives };
      
      if (nextLives === 0) {
        const winner = activeMatch[0] === team ? activeMatch[1] : activeMatch[0];
        setBanner(`MATCH TERMINÉ ! ${TEAM_LABELS[winner]} gagne le duel.`);
        handleMatchWinner(winner);
      } else {
        setBanner(`${TEAM_LABELS[team]} perd 1 vie. ${reason}`);
      }
      
      return next;
    });
    
    pulse();
  }

  function approveQuestion() {
    if (phase === 'question') {
      if (matchType === 'discussion') {
        setBanner(`Question validée. ${TEAM_LABELS[starterTeam]} a 10 secondes.`);
        startTimer(10, 'answer');
      } else {
        setBanner('Question validée. L’enchère commence pour 5 secondes.');
        startTimer(5, 'auctionBid');
      }
      pulse();
    }
  }

  function rejectQuestion() {
    const count = questionRejects + 1;
    setQuestionRejects(count);
    if (count >= 2) {
      setQuestionRejects(0);
      setBanner('Question refusée deux fois. Une nouvelle question est demandée.');
      pulse();
      return;
    }
    setBanner('Question refusée. Nouvelle proposition attendue.');
    pulse();
  }

  function approveAnswer() {
    if (phase !== 'answer' && phase !== 'auctionAnswer') {
      return;
    }

    setTimerRunning(false);
    setPhase('result');
    setTimer(0);
    setAnswerRejects(0);
    setBanner(`Réponse validée pour ${TEAM_LABELS[responderTeam]}.`);
    pulse();
  }

  function rejectAnswer() {
    if (phase !== 'answer' && phase !== 'auctionAnswer') {
      return;
    }

    const count = answerRejects + 1;
    setAnswerRejects(count);

    if (count >= 2) {
      setAnswerRejects(0);
      loseLife(responderTeam, 'Le juge a refusé deux réponses.');
      return;
    }

    setBanner(`Réponse refusée une première fois. ${TEAM_LABELS[responderTeam]} peut réessayer.`);
    setTimer(phase === 'answer' ? 10 : 30);
    setTimerRunning(true);
    pulse();
  }

  const logoTranslate = logoPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -6],
  });

  const panelScale = panelFloat.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.015],
  });

  const liveScale = livePulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.12],
  });

  return (
    <View style={styles.root}>
      <View style={styles.backgroundStripeA} />
      <View style={styles.backgroundStripeB} />
      <View style={styles.backgroundStripeC} />
      <View style={styles.backgroundNoise} />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + 14,
            paddingBottom: insets.bottom + 32,
          },
        ]}
        showsVerticalScrollIndicator={false}>
        <Animated.View
          style={[
            styles.hero,
            {
              transform: [{ translateY: logoTranslate }],
            },
          ]}>
          <View style={styles.heroTopRow}>
            <Animated.View style={{ transform: [{ scale: liveScale }] }}>
              <View style={styles.liveBadge}>
                <Text style={styles.liveBadgeText}>LIVE</Text>
              </View>
            </Animated.View>
            <View style={styles.titleWrap}>
              <Text style={styles.kicker}>jeu d’équipes</Text>
              <Text style={styles.title}>Neuro Clash</Text>
              <Text style={styles.subtitle}>
                Duel vocal, arbitré, en ligne ou sur réseau local.
              </Text>
            </View>
            <BrainLogo size={92} />
          </View>

          <View style={styles.banner}>
            <Text style={styles.bannerText}>{banner}</Text>
          </View>
        </Animated.View>

        <Animated.View style={[styles.card, { transform: [{ scale: panelScale }] }]}>
          <SectionHeader
            title="Connexion"
            caption="Choisis le rôle et le mode réseau avant de lancer le tournoi."
          />
          <View style={styles.rowGap}>
            <ToggleChip
              label="Hôte"
              active={mode === 'host'}
              color={COLORS.pink}
              onPress={() => {
                setMode('host');
                setBanner('Le mode hôte contrôle le juge et l’arène.');
                pulse();
              }}
            />
            <ToggleChip
              label="Joueur"
              active={mode === 'player'}
              color={COLORS.purple}
              onPress={() => {
                setMode('player');
                setBanner('Le mode joueur rejoint l’arène.');
                pulse();
              }}
            />
            <ToggleChip
              label="Réseau local"
              active={network === 'local'}
              color={COLORS.orange}
              onPress={() => {
                setNetwork('local');
                setBanner('Réseau local activé pour le matchmaking sur Wi-Fi.');
                pulse();
              }}
            />
            <ToggleChip
              label="En ligne"
              active={network === 'online'}
              color={COLORS.blue}
              onPress={() => {
                setNetwork('online');
                setBanner('Mode Internet activé pour jouer à distance.');
                pulse();
              }}
            />
          </View>

          <View style={styles.settingsRow}>
              <SettingLine
                label="Vibrations"
              value={hapticsOn}
              onChange={value => {
                setHapticsOn(value);
                setBanner(value ? 'Vibrations activées.' : 'Vibrations coupées.');
              }}
            />
            <SettingLine
              label="Musique"
              value={musicOn}
              onChange={value => {
                setMusicOn(value);
                setBanner(value ? 'Musique de suspense activée.' : 'Musique coupée.');
              }}
            />
          </View>
        </Animated.View>

        <PdfQuestionLab
          apiUrl={aiEndpoint}
          onApiUrlChange={setAiEndpoint}
          onGenerated={questions => {
            setPdfQuestions(questions);
          }}
          onStatus={message => {
            setBanner(message);
            pulse();
          }}
        />

        <View style={styles.card}>
          <SectionHeader
            title="Équipes"
            caption="2 à 5 joueurs par couleur. Le juge garde la main sur la partie."
          />
          {TEAM_KEYS.map(team => (
            <TeamCard
              key={team}
              label={TEAM_LABELS[team]}
              color={TEAM_COLORS[team]}
              count={players[team]}
              lives={lives[team]}
              onAdd={() => {
                bumpPlayers(team, 1);
                setBanner(`${TEAM_LABELS[team]} gagne un joueur.`);
                pulse();
              }}
              onRemove={() => {
                bumpPlayers(team, -1);
                setBanner(`${TEAM_LABELS[team]} perd un joueur.`);
                pulse();
              }}
            />
          ))}
        </View>

        <View style={styles.card}>
          <SectionHeader
            title="Tournoi"
            caption="L’arbre avance du quart jusqu’à la finale."
          />
          <View style={styles.bracket}>
            <BracketBox
              title="Demi-finale 1"
              left={tournament ? TEAM_LABELS[tournament.semi1.left] : TEAM_LABELS['bleu']}
              right={tournament ? TEAM_LABELS[tournament.semi1.right] : TEAM_LABELS['rouge']}
              winner={tournament?.semi1.winner ? TEAM_LABELS[tournament.semi1.winner] : 'En attente'}
              accentLeft={TEAM_COLORS['bleu']}
              accentRight={TEAM_COLORS['rouge']}
            />
            <BracketConnector />
            <BracketBox
              title="Demi-finale 2"
              left={tournament ? TEAM_LABELS[tournament.semi2.left] : TEAM_LABELS['jaune']}
              right={tournament ? TEAM_LABELS[tournament.semi2.right] : TEAM_LABELS['blanc']}
              winner={tournament?.semi2.winner ? TEAM_LABELS[tournament.semi2.winner] : 'En attente'}
              accentLeft={TEAM_COLORS['jaune']}
              accentRight={TEAM_COLORS['blanc']}
            />
            <BracketConnector />
            <BracketBox
              title="Finale"
              left={tournament?.final.left ? TEAM_LABELS[tournament.final.left] : 'Gagnant DF1'}
              right={tournament?.final.right ? TEAM_LABELS[tournament.final.right] : 'Gagnant DF2'}
              winner={tournament?.final.winner ? TEAM_LABELS[tournament.final.winner] : 'En attente'}
              accentLeft={COLORS.purple}
              accentRight={COLORS.orange}
            />
          </View>
          <View style={styles.rowGap}>
            <ActionButton label="Générer arbre" onPress={simulateBracket} color={COLORS.pink} />
            <ActionButton label="Tour suivant" onPress={nextMatchup} color={COLORS.blue} />
          </View>
        </View>

        <View style={styles.card}>
          <SectionHeader
            title="Duel en cours"
            caption="Le juge contrôle les questions, les réponses et les chronos."
          />
          <View style={styles.matchHeader}>
            <View style={styles.matchInfo}>
              <Text style={styles.matchTitle}>{currentMatchLabel}</Text>
              <Text style={styles.matchMeta}>
                Départ {TEAM_LABELS[starterTeam]} | Réponse {TEAM_LABELS[responderTeam]}
              </Text>
            </View>
            <View style={styles.timerPill}>
              <Text style={styles.timerLabel}>{timerValue}s</Text>
            </View>
          </View>

          {currentQuestion ? (
            <View style={styles.aiQuestionBox}>
              <Text style={styles.aiQuestionLabel}>Question IA (PDF)</Text>
              <Text style={styles.aiQuestionText}>{currentQuestion}</Text>
            </View>
          ) : null}

          <View style={styles.rowGap}>
            <ToggleChip
              label="Discussion"
              active={matchType === 'discussion'}
              color={COLORS.green}
              onPress={() => {
                setMatchType('discussion');
                setPhase('idle');
                setBanner('Mode discussion sélectionné.');
                pulse();
              }}
            />
            <ToggleChip
              label="Enchère"
              active={matchType === 'enchere'}
              color={COLORS.orange}
              onPress={() => {
                setMatchType('enchere');
                setPhase('idle');
                setBanner('Mode enchère sélectionné.');
                pulse();
              }}
            />
          </View>

          <View style={styles.rowGap}>
            <ActionButton label="Lancer duel" onPress={startDuel} color={COLORS.purple} />
            <ActionButton
              label="Question IA"
              onPress={pickAiQuestion}
              color={COLORS.pink}
            />
            <ActionButton
              label={timerRunning ? 'Pause chrono' : 'Relancer chrono'}
              onPress={() => {
                setTimerRunning(state => !state);
                setBanner(timerRunning ? 'Chrono en pause.' : 'Chrono relancé.');
                pulse();
              }}
              color={COLORS.blue}
            />
          </View>

          {matchType === 'discussion' ? (
            <>
              <Text style={styles.subSectionTitle}>Mode discussion</Text>
              <View style={styles.rowGap}>
                <ActionButton label="Valider question" onPress={approveQuestion} color={COLORS.green} />
                <ActionButton label="Refuser question" onPress={rejectQuestion} color={COLORS.red} />
              </View>
              <View style={styles.rowGap}>
                <ActionButton label="Valider réponse" onPress={approveAnswer} color={COLORS.green} />
                <ActionButton label="Refuser réponse" onPress={rejectAnswer} color={COLORS.red} />
              </View>
            </>
          ) : (
            <>
              <Text style={styles.subSectionTitle}>Mode enchère</Text>
              <View style={styles.bidRow}>
                <BidBox
                  label={TEAM_LABELS[activeMatch[0]]}
                  color={TEAM_COLORS[activeMatch[0]]}
                  value={leftBid}
                  onChange={setLeftBid}
                />
                <BidBox
                  label={TEAM_LABELS[activeMatch[1]]}
                  color={TEAM_COLORS[activeMatch[1]]}
                  value={rightBid}
                  onChange={setRightBid}
                />
              </View>
              <View style={styles.rowGap}>
                <ActionButton label="Valider question" onPress={approveQuestion} color={COLORS.green} />
                <ActionButton label="Refuser question" onPress={rejectQuestion} color={COLORS.red} />
              </View>
              <View style={styles.rowGap}>
                <ActionButton
                  label={`Réponse ${TEAM_LABELS[bidWinnerTeam]}`}
                  onPress={approveAnswer}
                  color={COLORS.orange}
                />
                <ActionButton label="Refuser réponse" onPress={rejectAnswer} color={COLORS.red} />
              </View>
            </>
          )}
        </View>

        <View style={styles.card}>
          <SectionHeader title="État juge" caption="Un panneau simple pour piloter les temps forts." />
          <View style={styles.statsRow}>
            {TEAM_KEYS.map(team => (
              <StatPill key={team} label={TEAM_LABELS[team]} value={`${lives[team]} vie(s)`} color={TEAM_COLORS[team]} />
            ))}
          </View>
          <View style={styles.statsRow}>
            <StatPill label="Question" value={`${questionRejects}/2 refus`} color={COLORS.pink} />
            <StatPill label="Réponse" value={`${answerRejects}/2 refus`} color={COLORS.orange} />
            <StatPill label="Rôle" value={mode === 'host' ? 'Hôte' : 'Joueur'} color={judgeColor} />
            <StatPill label="IA PDF" value={`${pdfQuestions.length} question(s)`} color={COLORS.green} />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

type TeamCardProps = {
  label: string;
  color: string;
  count: number;
  lives: number;
  onAdd: () => void;
  onRemove: () => void;
};

function TeamCard({ label, color, count, lives, onAdd, onRemove }: TeamCardProps) {
  return (
    <View style={styles.teamCard}>
      <View style={styles.teamInfo}>
        <View style={[styles.teamSwatch, { backgroundColor: color }]} />
        <View>
          <Text style={styles.teamLabel}>{label}</Text>
          <Text style={styles.teamMeta}>
            {count} joueur(s) · {lives} vie(s)
          </Text>
        </View>
      </View>
      <View style={styles.teamActions}>
        <MiniAction label="-" color={color} onPress={onRemove} />
        <MiniAction label="+" color={color} onPress={onAdd} />
      </View>
    </View>
  );
}

type MiniActionProps = {
  label: string;
  color: string;
  onPress: () => void;
};

function MiniAction({ label, color, onPress }: MiniActionProps) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.miniAction, { borderColor: color, opacity: pressed ? 0.8 : 1 }]}>
      <Text style={[styles.miniActionText, { color }]}>{label}</Text>
    </Pressable>
  );
}

type BracketBoxProps = {
  title: string;
  left: string;
  right: string;
  winner: string;
  accentLeft: string;
  accentRight: string;
};

function BracketBox({ title, left, right, winner, accentLeft, accentRight }: BracketBoxProps) {
  return (
    <View style={styles.bracketBox}>
      <Text style={styles.bracketTitle}>{title}</Text>
      <View style={styles.bracketRow}>
        <View style={[styles.bracketTeam, { borderColor: accentLeft }]}>
          <View style={[styles.bracketAccent, { backgroundColor: accentLeft }]} />
          <Text style={styles.bracketTeamText}>{left}</Text>
        </View>
        <View style={[styles.bracketTeam, { borderColor: accentRight }]}>
          <View style={[styles.bracketAccent, { backgroundColor: accentRight }]} />
          <Text style={styles.bracketTeamText}>{right}</Text>
        </View>
      </View>
      <View style={styles.winnerPill}>
        <Text style={styles.winnerLabel}>Vainqueur</Text>
        <Text style={styles.winnerText}>{winner}</Text>
      </View>
    </View>
  );
}

function BracketConnector() {
  return <View style={styles.connector} />;
}

type BidBoxProps = {
  label: string;
  color: string;
  value: number;
  onChange: (next: number) => void;
};

function BidBox({ label, color, value, onChange }: BidBoxProps) {
  return (
    <View style={[styles.bidBox, { borderColor: color }]}>
      <Text style={styles.bidLabel}>{label}</Text>
      <View style={styles.bidValueRow}>
        <Pressable onPress={() => onChange(Math.max(1, value - 1))} style={[styles.bidStep, { borderColor: color }]}>
          <Text style={[styles.bidStepText, { color }]}>-</Text>
        </Pressable>
        <Text style={styles.bidValue}>{value}</Text>
        <Pressable onPress={() => onChange(Math.min(9, value + 1))} style={[styles.bidStep, { borderColor: color }]}>
          <Text style={[styles.bidStepText, { color }]}>+</Text>
        </Pressable>
      </View>
      <Text style={styles.bidHint}>Annonce un nombre avant la fin du chrono.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scrollContent: {
    paddingHorizontal: 16,
    gap: 14,
  },
  backgroundStripeA: {
    position: 'absolute',
    top: -60,
    right: -90,
    width: 260,
    height: 260,
    borderRadius: 52,
    backgroundColor: 'rgba(214,41,118,0.12)',
    transform: [{ rotate: '18deg' }],
  },
  backgroundStripeB: {
    position: 'absolute',
    top: 170,
    left: -120,
    width: 300,
    height: 260,
    borderRadius: 70,
    backgroundColor: 'rgba(75,91,213,0.12)',
    transform: [{ rotate: '-16deg' }],
  },
  backgroundStripeC: {
    position: 'absolute',
    bottom: 100,
    right: -70,
    width: 260,
    height: 220,
    borderRadius: 70,
    backgroundColor: 'rgba(250,126,30,0.12)',
    transform: [{ rotate: '12deg' }],
  },
  backgroundNoise: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    opacity: 0.03,
    backgroundColor: '#ffffff',
  },
  hero: {
    gap: 12,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  liveBadge: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.red,
    alignSelf: 'flex-start',
  },
  liveBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0,
  },
  titleWrap: {
    flex: 1,
    gap: 2,
  },
  kicker: {
    color: COLORS.yellow,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  title: {
    color: COLORS.text,
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 0,
  },
  subtitle: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  banner: {
    borderRadius: 16,
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  bannerText: {
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 18,
  },
  card: {
    borderRadius: 18,
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 14,
    gap: 12,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  rowGap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  settingsRow: {
    gap: 10,
  },
  teamCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },
  teamInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  teamSwatch: {
    width: 14,
    height: 14,
    borderRadius: 999,
  },
  teamLabel: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
  },
  teamMeta: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 2,
  },
  teamActions: {
    flexDirection: 'row',
    gap: 8,
  },
  miniAction: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.panelAlt,
  },
  miniActionText: {
    fontSize: 18,
    fontWeight: '900',
  },
  bracket: {
    gap: 10,
  },
  bracketBox: {
    padding: 12,
    borderRadius: 16,
    backgroundColor: COLORS.panelAlt,
    borderWidth: 1,
    borderColor: COLORS.line,
    gap: 10,
  },
  bracketTitle: {
    color: COLORS.yellow,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  bracketRow: {
    flexDirection: 'row',
    gap: 8,
  },
  bracketTeam: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 10,
    gap: 6,
  },
  bracketAccent: {
    width: 26,
    height: 4,
    borderRadius: 999,
  },
  bracketTeamText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  winnerPill: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.panel,
  },
  winnerLabel: {
    color: COLORS.muted,
    fontSize: 11,
    textTransform: 'uppercase',
    fontWeight: '700',
  },
  winnerText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
  },
  connector: {
    width: 2,
    height: 14,
    borderRadius: 999,
    backgroundColor: COLORS.line,
    alignSelf: 'center',
  },
  matchHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  matchInfo: {
    flex: 1,
    gap: 3,
  },
  matchTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '900',
  },
  matchMeta: {
    color: COLORS.muted,
    fontSize: 12,
  },
  timerPill: {
    minWidth: 62,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
  },
  timerLabel: {
    color: COLORS.yellow,
    fontSize: 22,
    fontWeight: '900',
  },
  subSectionTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
    marginTop: 4,
  },
  aiQuestionBox: {
    backgroundColor: COLORS.panelAlt,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.pink,
    padding: 12,
    marginTop: 8,
    gap: 4,
  },
  aiQuestionLabel: {
    color: COLORS.pink,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  aiQuestionText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 19,
  },
  actionButton: {

    flexDirection: 'row',
    gap: 10,
  },
  bidBox: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    backgroundColor: COLORS.panelAlt,
    gap: 10,
  },
  bidLabel: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
  },
  bidValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bidStep: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.panel,
  },
  bidStepText: {
    fontSize: 20,
    fontWeight: '900',
  },
  bidValue: {
    color: COLORS.yellow,
    fontSize: 24,
    fontWeight: '900',
  },
  bidHint: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
});

export default App;
