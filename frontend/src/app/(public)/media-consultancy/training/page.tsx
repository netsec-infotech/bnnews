'use client';

import React from 'react';
import { ServiceDetailTemplate } from '../../../../components/consultancy/ServiceDetailTemplate';
import { CONSULTANCY_SERVICES } from '../../../../components/consultancy/consultancyData';

export default function TrainingPage() {
  const svc = CONSULTANCY_SERVICES.find((s) => s.categoryCode === 'TRAINING')!;
  return (
    <ServiceDetailTemplate
      badge="NEWSROOM TRAINING"
      title={svc.title}
      titleGu={svc.titleGu}
      subtitle="રિપોર્ટર્સ, સંપાદકો અને ડિજિટલ ટીમ માટે CMS પબ્લિશિંગ, વિડિયો એડિટિંગ, સોશિયલ મીડિયા અને ડિજિટલ સિક્યોરિટી તાલીમ."
      deliverables={svc.deliverables}
      deliverablesGu={svc.deliverablesGu}
      defaultServiceName="Newsroom Technology & Training"
    />
  );
}
