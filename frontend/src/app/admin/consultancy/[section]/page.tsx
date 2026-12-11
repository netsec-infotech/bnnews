'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { ConsultancyCrmShell } from '../../../../components/admin/consultancy/ConsultancyCrmShell';

export default function AdminConsultancySectionPage() {
  const params = useParams<{ section: string }>();
  return <ConsultancyCrmShell initialTab={params?.section || 'overview'} />;
}
