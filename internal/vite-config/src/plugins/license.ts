import type { PluginOption } from 'vite';

import { EOL } from 'node:os';

import { dateUtil, readPackageJSON } from '@vben/node-utils';

/**
 * 用于注入版权信息
 * @returns
 */
async function viteLicensePlugin(
  root = process.cwd(),
): Promise<PluginOption | undefined> {
  const {
    author,
    description = '',
    homepage = '',
    license = 'Apache-2.0',
    name = 'Anda ERP Web',
    version = '',
  } = await readPackageJSON(root);
  const authorName =
    typeof author === 'object' ? (author?.name ?? '') : (author ?? '');
  const authorEmail = typeof author === 'object' ? (author?.email ?? '') : '';

  return {
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      handler(_options, bundle) {
        const year = dateUtil().format('YYYY');
        const date = dateUtil().format('YYYY-MM-DD');
        const copyrightText = [
          '/*!',
          `  * ${name}`,
          `  * Version: ${version}`,
          ...(authorName ? [`  * Author: ${authorName}`] : []),
          ...(authorName ? [`  * Copyright (C) ${year} ${authorName}`] : []),
          `  * License: ${license}`,
          '  * Based on Vue Vben Admin (Copyright (c) 2024-present, Vben, MIT License)',
          ...(description ? [`  * Description: ${description}`] : []),
          `  * Date Created: ${date}`,
          ...(homepage ? [`  * Homepage: ${homepage}`] : []),
          ...(authorEmail ? [`  * Contact: ${authorEmail}`] : []),
          '*/',
        ].join(EOL);

        for (const [, fileContent] of Object.entries(bundle)) {
          if (fileContent.type === 'chunk' && fileContent.isEntry) {
            // 插入版权信息
            const content = fileContent.code;
            const updatedContent = `${copyrightText}${EOL}${content}`;
            // 更新bundle
            fileContent.code = updatedContent;
          }
        }
      },
      order: 'post',
    },
    name: 'vite:license',
  };
}

export { viteLicensePlugin };
