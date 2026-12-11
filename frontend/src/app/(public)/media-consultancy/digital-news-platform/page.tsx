'use client';

import React from 'react';
import { ServiceDetailTemplate } from '../../../../components/consultancy/ServiceDetailTemplate';
import { CONSULTANCY_SERVICES } from '../../../../components/consultancy/consultancyData';

export default function DigitalNewsPlatformPage() {
  const svc = CONSULTANCY_SERVICES.find((s) => s.categoryCode === 'DIGITAL')!;
  return (
    <ServiceDetailTemplate
      badge="DIGITAL PLATFORM & APPS"
      title={svc.title}
      titleGu={svc.titleGu}
      subtitle="આધુનિક ન્યૂઝ વેબસાઇટ, Android અને iOS મોબાઇલ એપ્સ, એડમિન CMS ડેશબોર્ડ, ક્લાઉડ હોસ્ટિંગ અને SEO સેટઅપ."
      deliverables={svc.deliverables}
      deliverablesGu={svc.deliverablesGu}
      defaultServiceName="Digital News Platform Development"
    />
  );
}
