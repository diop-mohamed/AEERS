// Types alignés sur les tables et vues documentées dans CAHIER_DES_CHARGES.md.
// À régénérer et comparer avec `supabase gen types` dès qu'un accès au projet
// Supabase est disponible : ce fichier n'a pas été généré depuis la base distante.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

type Relation<Row, Insert = Partial<Row>, Update = Partial<Row>> = {
	Row: Row
	Insert: Insert
	Update: Update
	Relationships: []
}

type MembreRow = {
	id: string
	email: string
	nom: string
	prenom: string
	telephone: string
	photo_path: string | null
	situation: 'eleve' | 'etudiant'
	etablissement: string | null
	filiere: string | null
	localite: string | null
	statut: 'en_attente' | 'valide' | 'refuse'
	role: 'membre' | 'president' | 'adjoint' | 'tresorier' | 'secretaire'
	numero_membre: string | null
	date_inscription: string | null
	date_validation: string | null
	valide_par: string | null
}

type CotisationRow = {
	id: string
	membre_id: string | null
	membre_nom: string
	mois: string
	montant: number
	date_paiement: string
	enregistre_par: string
	note: string | null
}

type DepenseRow = {
	id: string
	intitule: string
	montant: number
	date_depense: string
	categorie: string | null
	recu_path: string | null
	enregistre_par: string
}

type RecetteRow = {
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

export type Database = {
	public: {
		Tables: {
			membres: Relation<MembreRow, Pick<MembreRow, 'id' | 'email' | 'nom' | 'prenom' | 'telephone' | 'filiere' | 'localite'> & Partial<MembreRow>>
			tuteurs: Relation<{ membre_id: string; nom_tuteur: string; telephone_tuteur: string }, { membre_id: string; nom_tuteur: string; telephone_tuteur: string }>
			annuaire: Relation<{ membre_id: string; prenom: string; nom: string; premier_mois_du: string }>
			cotisations: Relation<CotisationRow, Pick<CotisationRow, 'membre_id' | 'mois' | 'montant' | 'date_paiement'> & Partial<CotisationRow>>
			depenses: Relation<DepenseRow, Pick<DepenseRow, 'id' | 'intitule' | 'montant' | 'date_depense'> & Partial<DepenseRow>>
			recettes: Relation<RecetteRow, Pick<RecetteRow, 'id' | 'intitule' | 'provenance' | 'montant' | 'date_recette'> & Partial<RecetteRow>>
			finances_resume: Relation<{ total_cotisations: number; total_recettes: number; total_depenses: number; solde: number; nombre_membres: number }>
			parametres_cotisation: Relation<{ id: string; montant: number; a_partir_du: string; cree_par: string }, Pick<{ id: string; montant: number; a_partir_du: string; cree_par: string }, 'montant' | 'a_partir_du' | 'cree_par'> & Partial<{ id: string; montant: number; a_partir_du: string; cree_par: string }>>
			historique: Relation<{ table_name: string; operation: string; row_id: string; ancien: Json | null; nouveau: Json | null; auteur: string; date_action: string }>
		}
		Views: {
			etat_mensuel: { Row: { membre_id: string; prenom: string; nom: string; mois: string; montant_du: number; montant_paye: number; reste: number }; Relationships: [] }
			etat_dettes: { Row: { membre_id: string; prenom: string; nom: string; total_du: number; total_paye: number; reste_a_payer: number; mois_en_retard: number }; Relationships: [] }
		}
		Functions: Record<never, never>
		Enums: Record<never, never>
		CompositeTypes: Record<never, never>
	}
}
