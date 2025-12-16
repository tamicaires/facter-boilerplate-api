import { Injectable } from '@nestjs/common';
import { AbilityBuilder, PureAbility, AbilityClass } from '@casl/ability';
import { Action, Subject, RawPermission } from './casl.types';

export type AppAbility = PureAbility<[Action, Subject]>;
const AppAbilityClass = PureAbility as AbilityClass<AppAbility>;

@Injectable()
export class AbilityFactory {
  createForPermissions(permissions: RawPermission[]): AppAbility {
    const { can, build } = new AbilityBuilder<AppAbility>(AppAbilityClass);

    for (const permission of permissions) {
      const action = permission.action as Action;
      const subject = permission.subject as Subject;
      can(action, subject);
    }

    return build();
  }

  createForOwner(): AppAbility {
    const { can, build } = new AbilityBuilder<AppAbility>(AppAbilityClass);
    can('manage', 'all');
    return build();
  }

  createEmpty(): AppAbility {
    const { build } = new AbilityBuilder<AppAbility>(AppAbilityClass);
    return build();
  }
}
