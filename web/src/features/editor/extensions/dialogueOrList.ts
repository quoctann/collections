import { InputRule, wrappingInputRule } from '@tiptap/core';
import { BulletList } from '@tiptap/extension-list';

/** In literature a dash opens a line of dialogue; elsewhere it starts a list. */
export const DialogueOrList = BulletList.extend<
  { isLiterature: () => boolean } & NonNullable<(typeof BulletList)['options']>
>({
  addInputRules() {
    const { isLiterature } = this.options;
    const find = /^\s*([-+*])\s$/;
    const list = wrappingInputRule({ find, type: this.type });

    return [
      new InputRule({
        find,
        handler: (props) => {
          if (isLiterature() && props.match[1] === '-') {
            props.state.tr.insertText('– ', props.range.from, props.range.to);

            return;
          }

          return list.handler(props);
        },
      }),
    ];
  },
});
