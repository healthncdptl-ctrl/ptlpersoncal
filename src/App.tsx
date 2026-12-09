/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { CalorieDashboard } from './components/CalorieDashboard';
import { HnLoginScreen } from './components/HnLoginScreen';
import { SupabaseSqlModal } from './components/SupabaseSqlModal';
import { PatientRecord } from './lib/supabase';

export default function App() {
  const [patient, setPatient] = useState<PatientRecord | null>(null);
  const [isSqlModalOpen, setIsSqlModalOpen] = useState(false);

  return (
    <>
      {patient ? (
        <CalorieDashboard
          patient={patient}
          onLogout={() => setPatient(null)}
          onOpenSqlModal={() => setIsSqlModalOpen(true)}
        />
      ) : (
        <HnLoginScreen
          onLoginSuccess={(loggedInPatient) => setPatient(loggedInPatient)}
          onOpenSqlModal={() => setIsSqlModalOpen(true)}
        />
      )}

      <SupabaseSqlModal
        isOpen={isSqlModalOpen}
        onClose={() => setIsSqlModalOpen(false)}
      />
    </>
  );
}
