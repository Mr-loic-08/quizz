import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  TextInput,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import DocumentPicker, {
  type DocumentPickerResponse,
} from 'react-native-document-picker';
import { COLORS } from '../theme/colors';
import { SectionHeader } from './ui/SectionHeader';
import { ActionButton } from './ui/ActionButton';

type PdfQuestionLabProps = {
  apiUrl?: string;
  onApiUrlChange?: (next: string) => void;
  onGenerated?: (questions: string[], sourceLabel: string) => void;
  onStatus?: (status: string) => void;
};

function normalizeTheme(filename: string) {
  const base = filename.replace(/\.[^.]+$/, '');
  const readable = base
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return readable || 'le cours';
}

function makeMockQuestions(theme: string) {
  return [
    `Selon ${theme}, quelle notion relie le plus clairement les idées principales du document ?`,
    `Dans ${theme}, quelle définition doit être retenue pour éviter une confusion en début de réponse ?`,
    `Quel exemple tiré de ${theme} peut être utilisé pour justifier une réponse en 10 secondes ?`,
    `Si tu devais résumer ${theme} en une phrase, quel serait le point essentiel à conserver ?`,
    `Quelle différence importante faut-il retenir dans ${theme} avant d'aller en enchère ?`,
  ];
}

async function generateQuestionsFromApi(
  apiUrl: string,
  file: DocumentPickerResponse,
) {
  const form = new FormData();
  form.append(
    'file',
    {
      uri: file.fileCopyUri ?? file.uri,
      type: file.type ?? 'application/pdf',
      name: file.name ?? 'cours.pdf',
    } as never,
  );
  form.append('mode', 'questions');

  const response = await fetch(apiUrl, {
    method: 'POST',
    body: form,
  });

  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }

  const payload = (await response.json()) as { questions?: unknown };
  if (!Array.isArray(payload.questions)) {
    return [];
  }

  return payload.questions
    .map(item => String(item).trim())
    .filter(Boolean);
}

function PdfQuestionLab({
  apiUrl = '',
  onApiUrlChange,
  onGenerated,
  onStatus,
}: PdfQuestionLabProps) {
  const [file, setFile] = useState<DocumentPickerResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [questions, setQuestions] = useState<string[]>([]);
  const [localStatus, setLocalStatus] = useState(
    'Importe un PDF de cours pour préparer la génération.',
  );

  const theme = useMemo(() => {
    if (!file?.name) {
      return 'le cours';
    }
    return normalizeTheme(file.name);
  }, [file?.name]);

  const statsLine = file
    ? `${file.name ?? 'PDF'} · ${file.size ? `${Math.round(file.size / 1024)} Ko` : 'taille inconnue'}`
    : 'Aucun PDF sélectionné';

  async function pickFile() {
    try {
      const picked = await DocumentPicker.pickSingle({
        type: DocumentPicker.types.pdf,
        copyTo: 'cachesDirectory',
      });
      setFile(picked);
      setQuestions([]);
      const message = `PDF chargé: ${picked.name ?? 'document sans nom'}.`;
      setLocalStatus(message);
      onStatus?.(message);
    } catch (error) {
      if (DocumentPicker.isCancel(error)) {
        return;
      }
      const message = 'Impossible d’ouvrir le sélecteur de PDF.';
      setLocalStatus(message);
      onStatus?.(message);
    }
  }

  async function generateQuestions() {
    if (!file) {
      const message = 'Sélectionne d’abord un PDF.';
      setLocalStatus(message);
      onStatus?.(message);
      return;
    }

    setLoading(true);
    const preparingMessage = 'Envoi du PDF vers le moteur IA...';
    setLocalStatus(preparingMessage);
    onStatus?.(preparingMessage);

    try {
      let nextQuestions: string[] = [];

      if (apiUrl.trim()) {
        nextQuestions = await generateQuestionsFromApi(apiUrl.trim(), file);
      }

      if (!nextQuestions.length) {
        nextQuestions = makeMockQuestions(theme);
      }

      setQuestions(nextQuestions);
      const doneMessage = `${nextQuestions.length} question(s) prête(s) pour ${theme}.`;
      setLocalStatus(doneMessage);
      onGenerated?.(nextQuestions, file.name ?? 'PDF');
      onStatus?.(doneMessage);
    } catch (error) {
      const fallbackQuestions = makeMockQuestions(theme);
      setQuestions(fallbackQuestions);
      const doneMessage = `${fallbackQuestions.length} question(s) générée(s) en mode démo.`;
      setLocalStatus(doneMessage);
      onGenerated?.(fallbackQuestions, file.name ?? 'PDF');
      onStatus?.(doneMessage);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.card}>
      <SectionHeader
        title="IA & PDF"
        caption="Importe un PDF de cours puis envoie-le à ton backend IA pour générer des questions."
      />

      <View style={styles.statusBlock}>
        <Text style={styles.statusTitle}>Source actuelle</Text>
        <Text style={styles.statusText}>{statsLine}</Text>
        <Text style={styles.statusHint}>{localStatus}</Text>
      </View>

      <View style={styles.inputBlock}>
        <Text style={styles.inputLabel}>Backend IA</Text>
        <TextInput
          value={apiUrl}
          onChangeText={next => onApiUrlChange?.(next)}
          placeholder="http://10.0.2.2:3001/api/questions"
          placeholderTextColor={COLORS.muted}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          style={styles.input}
        />
        <Text style={styles.inputHint}>
          Utilise l’adresse de ton serveur local ou distant. Sur émulateur Android, `10.0.2.2` pointe vers ta machine.
        </Text>
      </View>

      <View style={styles.rowGap}>
        <ActionButton label="Choisir un PDF" onPress={pickFile} color={COLORS.purple} />
        <ActionButton
          label={loading ? 'Génération...' : 'Générer les questions'}
          onPress={generateQuestions}
          color={COLORS.green}
        />
      </View>

      <View style={styles.metaRow}>
        <MetaPill label="Mode" value={apiUrl.trim() ? 'Backend IA' : 'Démo locale'} color={apiUrl.trim() ? COLORS.blue : COLORS.orange} />
        <MetaPill label="Thème" value={theme} color={COLORS.yellow} />
      </View>

      {loading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator color={COLORS.pink} />
          <Text style={styles.loadingText}>Le PDF est en cours d’analyse.</Text>
        </View>
      ) : null}

      {questions.length ? (
        <View style={styles.questionList}>
          <Text style={styles.listTitle}>Questions prêtes</Text>
          {questions.map((question, index) => (
            <View key={`${question}-${index}`} style={styles.questionItem}>
              <View style={styles.questionIndex}>
                <Text style={styles.questionIndexText}>{index + 1}</Text>
              </View>
              <Text style={styles.questionText}>{question}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

type MetaPillProps = {
  label: string;
  value: string;
  color: string;
};

function MetaPill({ label, value, color }: MetaPillProps) {
  return (
    <View style={[styles.metaPill, { borderColor: color }]}>
      <Text style={styles.metaLabel}>{label}</Text>
      <Text style={[styles.metaValue, { color }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 14,
    gap: 12,
  },
  statusBlock: {
    borderRadius: 16,
    backgroundColor: COLORS.panelAlt,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 12,
    gap: 4,
  },
  statusTitle: {
    color: COLORS.yellow,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  statusText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  statusHint: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  inputBlock: {
    gap: 8,
    borderRadius: 16,
    backgroundColor: COLORS.panelAlt,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 12,
  },
  inputLabel: {
    color: COLORS.yellow,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  input: {
    color: COLORS.text,
    fontSize: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.panel,
  },
  inputHint: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  rowGap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metaPill: {
    flexGrow: 1,
    minWidth: '46%',
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: COLORS.panelAlt,
    gap: 4,
  },
  metaLabel: {
    color: COLORS.muted,
    fontSize: 11,
    textTransform: 'uppercase',
    fontWeight: '700',
  },
  metaValue: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    color: COLORS.muted,
    fontSize: 12,
  },
  questionList: {
    gap: 10,
  },
  listTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
  },
  questionItem: {
    flexDirection: 'row',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.panelAlt,
    padding: 12,
  },
  questionIndex: {
    width: 26,
    height: 26,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.pink,
  },
  questionIndexText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
  },
  questionText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 18,
  },
});

export default PdfQuestionLab;
