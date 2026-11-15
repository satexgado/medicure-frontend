/**
 * Fiche patient rapide : réponse de `GET /api/patients/{code}/summary`.
 * Chaque section est ABSENTE quand le profil n'a pas le droit correspondant (jamais `null` à la place) :
 * l'interface n'invente donc aucune règle de droits, elle affiche ce que le serveur a envoyé.
 */
export interface SummaryIdentity {
  code: string;
  nom_complet: string;
  sexe: string | null;
  age: number | null;
  identite_verifiee: boolean;
  redirected_from: string | null;
}

export interface SummaryAdministrative {
  telephone: string | null;
  quartier: string | null;
  compte_portail: boolean;
  urgence_nom: string | null;
  urgence_tel: string | null;
  couverture: { type: string; organisme: string | null; part: number | null; valide_jusqu_au: string | null; valide: boolean };
  derniere_visite: string | null;
}

export interface SummaryAppointment {
  date: string;
  time: string;
  practitioner: string;
  motif: string | null;
  status: string;
}

export interface SummaryInvoice {
  code: string;
  date: string;
  due: number;
}

export interface SummaryBalance {
  due: number;
  count: number;
  invoices: SummaryInvoice[];
}

export interface SummaryVitals {
  recorded_at: string;
  date: string;
  systolic: number | null;
  diastolic: number | null;
  pulse: number | null;
  temperature: number | null;
  respiratory_rate: number | null;
  spo2: number | null;
  weight_kg: number | null;
  flags: Record<string, boolean>;
}

export interface SummaryClinical {
  allergies: { substance: string; kind: string }[];
  antecedents: { label: string; neutral: boolean }[];
  traitements: { label: string; neutral: boolean }[];
  constantes: SummaryVitals | null;
}

export interface SummaryStay {
  code: string;
  admitted_on: string | null;
  motif: string | null;
  bed: string | null;
  room: string | null;
}

/** Étape du parcours du jour (absent sans droit de voir une station, ou si le patient n'en a touché aucune aujourd'hui). */
export interface SummaryJourneyStep {
  key: string;
  label: string;
  state: 'active' | 'done';
  since: string | null;
}

export interface PatientSummary {
  identite: SummaryIdentity;
  administratif?: SummaryAdministrative;
  prochain_rdv?: SummaryAppointment | null;
  solde?: SummaryBalance;
  clinique?: SummaryClinical;
  sejour?: SummaryStay | null;
  parcours?: SummaryJourneyStep[];
}
