'use client';

import React from 'react';
import { ServiceDetailTemplate } from '../../../../components/consultancy/ServiceDetailTemplate';
import { CONSULTANCY_SERVICES } from '../../../../components/consultancy/consultancyData';

export default function StudioSetupPage() {
  const svc = CONSULTANCY_SERVICES.find((s) => s.categoryCode === 'STUDIO')!;
  return (
    <ServiceDetailTemplate
      badge="STUDIO & BROADCAST SETUP"
      title={svc.title}
      titleGu={svc.titleGu}
      subtitle="ન્યૂઝ ચેનલ અને ડિજિટલ સ્ટુડિયો માટે કેમેરા, લાઇટિંગ, ઓડિયો, લાઇવ સ્ટ્રીમિંગ, YouTube અને બ્રોડકાસ્ટ ગ્રાફિક્સ સેટઅપ."
      deliverables={svc.deliverables}
      deliverablesGu={svc.deliverablesGu}
      defaultServiceName="News Channel & Studio Setup"
    />
  );
}
