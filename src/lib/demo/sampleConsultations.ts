import type { ConsultationLanguage, NoteTemplateId } from "@/types/clinical";

export interface SampleConsultation {
  id: string;
  label: string;
  patientLabel: string;
  specialty: string;
  language: ConsultationLanguage;
  templateId: NoteTemplateId;
  durationSeconds: number;
  /** Historia clínica previa pegada para que la IA contextualice la transcripción */
  contextNotes: string;
  transcript: string;
}

export const SAMPLE_CONSULTATIONS: SampleConsultation[] = [
  {
    id: "sample-orl-pediatrica",
    label: "ORL Pediátrica — Hipertrofia adenoamigdalina y SAHOS",
    patientLabel: "Mateo Silva (5 años)",
    specialty: "Otorrinolaringología",
    language: "es",
    templateId: "orl_pediatrica",
    durationSeconds: 310,
    contextNotes: `HISTORIA PREVIA (Control hace 4 meses):
- Paciente de 5 años, peso 19 kg. Sin alergias medicamentosas conocidas.
- Antecedente de 4 episodios de otitis media aguda bilateral en el último año y respiración bucal crónica.
- En control previo se inició mometasona spray nasal 50 mcg (1 puff por fosa al día) por 8 semanas y se solicitó radiografía de cavum (hipertrofia adenoidea grado III que ocluye >75% de la columna aérea).`,
    transcript: `Médico: Buenos días, mamá. Cuénteme cómo evolucionó Mateo desde que empezamos con la mometasona nasal hace cuatro meses.
Madre: Buenos días, doctor. Al principio respiró un poco mejor por la nariz, pero el último mes volvió a roncar muy fuerte todas las noches. Incluso notamos pausas en la respiración de varios segundos y duerme muy inquieto, sudando bastante.
Médico: ¿Tuvo nuevos episodios de otitis o fiebre en estos meses?
Madre: Sí, hace tres semanas tuvo otra otitis media aguda en el oído derecho y el pediatra le indicó amoxicilina con ácido clavulánico por 7 días. Además notamos que sube mucho el volumen de la televisión.
Médico: Vamos a revisarlo. En la otoscopía de oído derecho se observa membrana timpánica retraída, deslustrada, con nivel hidroaéreo compatible con otitis media con efusión. En el oído izquierdo la membrana timpánica está opaca, también con ocupación de oído medio, sin signos inflamatorios agudos.
Médico: En la rinoscopía anterior mucosa pálida y cornetes levemente edematosos. En la orofaringe se objetiva hipertrofia amigdalina grado III-IV de Brodsky casi en espejo, con respiración bucal evidente. Cuello sin adenopatías patológicas.
Médico: Con la radiografía de cavum previa mostrando hipertrofia adenoidea obstructiva, las pausas respiratorias nocturnas compatibles con síndrome de apnea obstructiva del sueño infantil y la otitis media con efusión bilateral persistente, tiene criterio quirúrgico para adenoamigdalectomía más colocación de tubos de ventilación bilaterales.
Médico: Vamos a solicitar audiometría infantil e impedanciometría para documentar el compromiso auditivo y el prequirúrgico completo con laboratorio de coagulación y evaluación cardiológica. Mientras tanto continuamos con lavados nasales con solución fisiológica y mometasona nasal 50 mcg una vez al día. Si presenta fiebre alta, otalgia intensa o dificultad respiratoria marcada, consultar de inmediato.`,
  },
  {
    id: "sample-orl-rinologia",
    label: "Rinología — Rinosinusitis crónica y desviación septal",
    patientLabel: "Lucía Fernández (37 años)",
    specialty: "Otorrinolaringología",
    language: "es",
    templateId: "orl_rinologia",
    durationSeconds: 295,
    contextNotes: `HISTORIA PREVIA:
- Antecedente de rinitis alérgica perenne y asma leve bien controlada. Sin cirugías nasales previas.
- Hace 6 meses tratada con fluticasona nasal y cetirizina con mejoría parcial.
- Trae hoy informe de TC de senos paranasales sin contraste solicitada en consulta anterior.`,
    transcript: `Médico: Hola Lucía, cuénteme cómo sigue su nariz y si trajo la tomografía de senos paranasales.
Paciente: Hola doctor. Sigo con mucha obstrucción nasal, sobre todo del lado izquierdo, rinorrea espesa hacia atrás y hace dos meses casi no siento los olores. También tengo presión facial en las mejillas y la frente.
Médico: ¿Tiene fiebre, epistaxis o dolor dental?
Paciente: No, fiebre no tuve ni sangrado nasal.
Médico: Vamos a realizar una endoscopía nasal rígida. Se observa desviación septal obstructiva hacia fosa nasal izquierda con espolón posterior, hipertrofia compensatoria de cornete inferior derecho y edema mucoso en ambos meatos medios con secreción mucopurulenta escasa y pequeños pólipos grado I en meato medio izquierdo.
Médico: Revisando la tomografía de senos paranasales que trajo, se confirma velamiento parcial de ambos senos maxilares y celdas etmoidales anteriores con compromiso del complejo osteomeatal bilateral, además de la desviación del tabique nasal a izquierda.
Médico: Se trata de una rinosinusitis crónica con poliposis incipiente asociada a desviación septal obstructiva. Vamos a indicar lavados nasales de alto volumen con solución salina isotónica dos veces al día, budesonida nasal en irrigación o mometasona 50 mcg dos disparos por fosa cada 12 horas durante 8 semanas, y un ciclo corto de amoxicilina clavulánico 875/125 mg cada 12 horas por 10 días por la secreción mucopurulenta en meato medio. Mantenemos cetirizina 10 mg por la noche.
Médico: La controlamos en 6 semanas para evaluar respuesta al tratamiento médico máximo; si persiste obstrucción y velamiento, planificaremos septoplastia y cirugía endoscópica nasosinusal.`,
  },
  {
    id: "sample-orl-laringologia",
    label: "Laringología — Disfonía persistente y NFL",
    patientLabel: "Valeria Gómez (42 años)",
    specialty: "Otorrinolaringología",
    language: "es",
    templateId: "orl_laringologia",
    durationSeconds: 260,
    contextNotes: `HISTORIA PREVIA:
- Docente de escuela primaria (alta demanda vocal diaria). No tabaquista.
- Antecedente de reflujo gastroesofágico tratado ocasionalmente con omeprazol.
- Episodio previo de disfonía hace 1 año que cedió con reposo vocal.`,
    transcript: `Médico: Buenas tardes Valeria. Cuénteme sobre su voz.
Paciente: Buenas tardes doctor. Hace seis semanas que estoy disfónica, al final del día casi me quedo sin voz después de dar clases. También tengo mucho carraspeo por las mañanas y sensación de cuerpo extraño en la garganta.
Médico: ¿Tiene dificultad para tragar, dolor de oído irradiado o falta de aire?
Paciente: No, trago bien, no tengo dolor de oído ni falta de aire.
Médico: Realizamos nasofibrolaringoscopía flexible bajo anestesia tópica con lidocaína. Fosas nasales y rinofaringe libres. Base de lengua y epiglotis de aspecto normal. Bandas ventriculares con leve hiperfunción supraglótica.
Médico: A nivel glótico, ambas cuerdas vocales presentan movilidad simétrica conservada, con lesiones nodulares bilaterales simétricas en la unión del tercio anterior con el tercio medio del borde libre, compatibles con nódulos vocales bilaterales, generando cierre glótico en reloj de arena. Se observa además eritema y edema interaritenoideo compatible con reflujo faringolaríngeo.
Médico: No hay lesiones sospechosas de malignidad. El diagnóstico es disfonía por nódulos vocales bilaterales asociados a abuso vocal y reflujo faringolaríngeo.
Médico: Vamos a indicar derivación urgente a fonoaudiología para rehabilitación vocal, pautas estrictas de higiene vocal con hidratación abundante y evitar carraspeo, y esomeprazol 40 mg en ayunas durante 8 semanas más medidas antirreflujo nocturnas. Control con nueva nasofibrolaringoscopía en 8 semanas.`,
  },
  {
    id: "sample-orl-disfagia-infantil",
    label: "Disfagia Infantil — Evaluación deglutoria y FEES",
    patientLabel: "Sofía Benítez (14 meses)",
    specialty: "Otorrinolaringología",
    language: "es",
    templateId: "orl_disfagia_infantil",
    durationSeconds: 330,
    contextNotes: `HISTORIA PREVIA:
- Lactante de 14 meses, ex prematura de 32 semanas con antecedente de intubación orotraqueal por 9 días en neonatología.
- Dos internaciones por neumonía aspirativa / bronquiolitis prolongada en los últimos 6 meses.
- Curva de peso en percentilo 10. Alimentación actual por vía oral con mamadera y papillas; derivada por pediatría y neumonología por sospecha de trastorno de la deglución.`,
    transcript: `Médico: Hola papás de Sofía. Ya revisé la historia previa de neonatología y las internaciones respiratorias. Cuéntenme cómo son las comidas en casa.
Madre: Doctor, con los purés y semisólidos come bastante bien, pero cada vez que toma agua o leche líquida con mamadera tose, se atraganta y después le queda la voz como húmeda o con ruido en el pecho. Además tarda casi 45 minutos en terminar la mamadera y a veces rechaza el biberón.
Médico: ¿Presenta salida de leche por la nariz, cianosis o babeo excesivo?
Madre: Regurgitación nasal no tuvo ni se puso morada, pero sí tiene bastante sialorrea durante el día.
Médico: En el examen físico ORL y orofacial: paladar íntegro sin fisura submucosa, frenillo lingual sin anquiloglosia significativa, amígdalas grado I, otoscopía bilateral normal. Se escucha voz discretamente húmeda tras ofrecer agua.
Médico: Realizamos fibroendoscopía de la deglución (FEES) con endoscopio pediátrico. Anatomía laríngea normal, movilidad cordal bilateral conservada, sin parálisis de cuerdas vocales ni hendidura laríngea posterior visible. Escaso estancamiento salival en senos piriformes.
Médico: Durante la prueba con líquido claro teñido se evidencia disparo deglutorio retardado con penetración laríngea profunda y episodio de microaspiración con reflejo tusígeno tardío. Al probar con líquido espesado a consistencia néctar y semisólido tipo puré, el manejo del bolo es seguro, sin penetración ni aspiración y mínimo residuo valecular que aclara en segunda deglución.
Médico: El diagnóstico es disfagia orofaríngea infantil para líquidos claros con riesgo de aspiración silente, secundaria a inmadurez sensoriomotora post-prematurez.
Médico: Plan multidisciplinario: suspender líquidos claros libres y espesar toda bebida y leche a consistencia néctar con espesante comercial, continuar con semisólidos supervisados en postura erguida a 90 grados, iniciar terapia fonoaudiológica deglutoria dos veces por semana y solicitar videodeglución para valorar fase esofágica si persisten síntomas. Coordinar control nutricional y seguimiento en 4 semanas. Acudir a urgencias ante fiebre, dificultad respiratoria o episodios de ahogo con cambio de coloración.`,
  },
];
