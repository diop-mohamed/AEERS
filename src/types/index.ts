export type Role = 'membre' | 'president' | 'adjoint' | 'tresorier' | 'secretaire'
export type Statut = 'en_attente' | 'valide' | 'refuse'

export type Membre = {
  id: string
  email: string
  nom: string
  prenom: string
  telephone: string
  filiere: string | null
  localite: string | null
  situation: 'eleve' | 'etudiant'
  etablissement: string | null
  photo_path: string | null
  statut: Statut
  role: Role
  numero_membre: string | null
  date_inscription: string | null
  date_validation: string | null
}

export type Tuteur = { membre_id: string; nom_tuteur: string; telephone_tuteur: string }
export type AnnuaireMembre = { membre_id: string; prenom: string; nom: string; premier_mois_du: string }
export type Cotisation = {
  id: string
  membre_id: string | null
  membre_nom: string
  mois: string
  montant: number
  date_paiement: string
  enregistre_par: string
  note: string | null
}
export type Paiement = Cotisation
export type Depense = {
  id: string
  intitule: string
  montant: number
  date_depense: string
  categorie: string | null
  recu_path: string | null
  enregistre_par: string
}
export type Recette = {
  id: string
  intitule: string
  provenance: string
  categorie: string | null
  montant: number
  date_recette: string
  note: string | null
  piece_path: string | null
  enregistre_par: string
}
export type FinancesResume = {
  total_cotisations: number
  total_recettes: number
  total_depenses: number
  solde: number
  nombre_membres: number
}
export type EtatMensuel = {
  membre_id: string
  prenom: string
  nom: string
  mois: string
  montant_du: number
  montant_paye: number
  reste: number
}

export type EtatDette = {
  membre_id: string
  prenom: string
  nom: string
  total_du: number
  total_paye: number
  reste_a_payer: number
  mois_en_retard: number
}

export type Historique = {
  table_name: string
  operation: string
  row_id: string
  ancien: import('./database').Json | null
  nouveau: import('./database').Json | null
  auteur: string
  date_action: string
}
