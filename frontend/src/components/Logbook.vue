<template>
	<div class="grid">
		<div class="col-12">
			<div class="card">
				<div v-if="logbook" style="text-align: center; font-size: 1.8em; font-weight: bold; margin-bottom: .2em;">
					<i class="fa fa-book" style="vertical-align: middle; color: mediumorchid;"></i>
					<span style="vertical-align: middle; color: RGB(29,149,243); margin-left: .2em;">{{ logbook.name }}</span>
					<Button :label="$t('logbook_full_display')" severity="info" size="small" style="float: right" outlined @click="switchToFullDisplay" />
				</div>
				<Toolbar class="mb-0">
					<template #start>
						<Button :label="$t('global_go_back')" icon="fa fa-arrow-left" class="p-button-help" style="margin-right: 15px" @click="onReturnClick" />
						<Button :label="$t('global_new')" icon="pi pi-plus" class="p-button-primary" style="margin-right: 10px" @click="onNewClick" :disabled="!userInfo" />
						<Button v-if="canExport" :label="$t('logbook_export')" icon="pi pi-download" class="p-button-warning" style="margin-right: 10px" :loading="exporting" @click="toggleExportMenu" />
						<Menu ref="exportMenu" :model="exportMenuItems" :popup="true" />
					</template>

					<template #end>
						<div class="p-inputgroup">
							<Button :label="$t('global_reset')" icon="pi pi-refresh" class="p-button-success p-button-sm" @click="resetSearch"/>
							<InputText :placeholder="$t('logbook_search')" style="width: 20em" class="p-inputtext-sm" v-model="filters.search" @input="onSearchInput" />
							<Button :label="$t('global_advanced')" icon="pi pi-caret-down" class="p-button-primary p-button-sm" style="background-color: Peru; border-color: Peru;" @click="toggleSearch"/>
						</div>
					</template>
				</Toolbar>

				<DataTable :value="logs" dataKey="_id" :rows="25" :rowHover="true" showGridlines :removableSort="true"
							:paginator="true" paginatorPosition="both" ref="dt" v-model:first="currentPageFirstIndex"
							paginatorTemplate="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink CurrentPageReport RowsPerPageDropdown" :rowsPerPageOptions="[5,10,25,50]"
							currentPageReportTemplate="Showing {first} to {last} of {totalRecords} logs" responsiveLayout="stack"
							:lazy="true" :totalRecords="totalRecords" :loading="loading" @page="onPage($event)" @sort="onSort($event)"
							:rowClass="rowClass" @row-click="onRowClick">
					<template #empty>
						<div style="color: darkorange">
							{{ $t('global_no_data') }}
						</div>
					</template>

					<Column header="" headerStyle="width: 6em; text-align: left">
						<template #header>
							<div style="white-space: nowrap;">{{ $t('global_index') }}</div>
						</template>
						<template #body="slotProps">
							<!-- <span style="color: RGB(33,150,243)">{{currentPageFirstIndex + slotProps.index + 1}}</span> -->
							<span v-if="slotProps.data.draft" style="color: ForestGreen">Draft</span>
							<span v-else style="color: RGB(33,150,243)">{{ slotProps.index + 1 }}</span>
							<i v-if="!slotProps.data.draft" class="fa fa-clone" v-tooltip.right="'Clone'" style="color: skyblue; margin-left: .5em; cursor: pointer" @click="onCloneClick(slotProps.data)"></i>
						</template>
					</Column>
					<Column header="">
						<template #header>
							<div class="grid grid-nogutter" style="width: 100%">
								<div class="col-12" style="margin-bottom: 5px; white-space: nowrap;">{{ $t('global_log_create_date') }}</div>
								<div class="col-12">
									<Dropdown style="width: 100%" class="p-inputtext-sm" :placeholder="$t('global_select')" v-model="filters.year" :options="years" :showClear="true" @change="search()"></Dropdown>
								</div>
							</div>
						</template>
						<template #body="slotProps">
							<span class="logdetail-link" @click="onDetailClick(slotProps.data)">{{ showDate(slotProps.data.createdAt) }}</span>
						</template>
					</Column>
					<Column header="">
						<template #header>
							<div class="grid grid-nogutter" style="width: 100%">
								<div class="col-12" style="margin-bottom: 5px; white-space: nowrap;">{{ $t('global_log_author') }}</div>
								<div class="col-12">
									<InputText style="width: 100%" class="p-inputtext-sm" type="text" v-model="filters.author" :placeholder="$t('global_keyword')" @input="onSearchInput" />
								</div>
							</div>
						</template>
						<template #body="slotProps">
							<span v-if="slotProps.data.createdBy" class="logdetail-link" @click="onDetailClick(slotProps.data)">{{ slotProps.data.createdBy.name }}</span>
						</template>
					</Column>
					<Column header="">
						<template #header>
							<div class="grid grid-nogutter" style="width: 100%">
								<div class="col-12" style="margin-bottom: 5px; white-space: nowrap;">{{ $t('global_log_author_email') }}</div>
								<div class="col-12">
									<InputText style="width: 100%" class="p-inputtext-sm" type="text" v-model="filters.email" :placeholder="$t('global_keyword')" @input="onSearchInput" />
								</div>
							</div>
						</template>
						<template #body="slotProps">
							<span v-if="slotProps.data.createdBy" class="logdetail-link" @click="onDetailClick(slotProps.data)">{{ slotProps.data.createdBy.email }}</span>
						</template>
					</Column>
					<Column header="">
						<template #header>
							<div class="grid grid-nogutter" style="width: 100%">
								<div class="col-12" style="margin-bottom: 5px; white-space: nowrap;">{{ $t('global_log_category') }}</div>
								<div class="col-12">
									<Dropdown style="width: 100%" class="p-inputtext-sm" :placeholder="$t('global_select')" v-model="filters.category" :options="categories" :showClear="true" @change="search()"></Dropdown>
								</div>
							</div>
						</template>
						<template #body="slotProps">
							<span class="logdetail-link" @click="onDetailClick(slotProps.data)">
								{{ slotProps.data.category }}
							</span>
						</template>
					</Column>
					<Column header="">
						<template #header>
							<div class="grid grid-nogutter" style="width: 100%">
								<div class="col-12" style="margin-bottom: 5px; white-space: nowrap;">{{ $t('global_log_tag') }}</div>
								<div class="col-12">
									<Dropdown style="width: 100%" class="p-inputtext-sm" :placeholder="$t('global_select')" v-model="filters.tags" :options="tags" optionLabel="name" optionValue="_id" :showClear="true" @change="search()"></Dropdown>
								</div>
							</div>
						</template>
						<template #body="slotProps">
							<span class="logdetail-link" @click="onDetailClick(slotProps.data)">
								<span v-for="(item, index) in slotProps.data.tags" :key="index">
									<span v-if="item">
										<span v-if="index > 0">, </span>
										<span>{{ item.name }}</span>
									</span>
								</span>
							</span>
						</template>
					</Column>
					<Column header="" headerStyle="width: 15%">
						<template #header>
							<div class="grid grid-nogutter" style="width: 100%">
								<div class="col-12" style="margin-bottom: 5px; white-space: nowrap;">{{ $t('global_log_title') }}</div>
								<div class="col-12">
									<InputText style="width: 100%" class="p-inputtext-sm" type="text" v-model="filters.title" :placeholder="$t('global_keyword')" @input="onSearchInput" />
								</div>
							</div>
						</template>
						<template #body="slotProps">
							<span class="logdetail-link" @click="onDetailClick(slotProps.data)">{{ slotProps.data.title }}</span>
							<Badge v-if="slotProps.data.pinned" :value="$t('global_log_pinned')" severity="success" size="small" style="vertical-align: middle; margin-left: 0.5em; background-color: #e8f5e9; color: #2e7d32; border: 1px solid #4caf50;"/>
							<Badge v-if="slotProps.data.sharedEditing" :value="$t('global_log_shared_editing')" severity="info" size="small" style="vertical-align: middle; margin-left: 0.5em; background-color: #e3f2fd; color: #1976d2; border: 1px solid #90caf9;"/>
							<!-- <i v-if="slotProps.data.histories && slotProps.data.histories.length" style="color: orange; margin-left: .2em;" class="fa fa-clock-o fa-lg" v-tooltip.top="$t('global_modification_history')"></i> -->
						</template>
					</Column>
					<Column header="" headerStyle="width: 35%">
						<template #header>
							<div class="grid grid-nogutter" style="width: 100%">
								<div class="col-12" style="margin-bottom: 5px; white-space: nowrap;">{{ $t('global_log_description') }}</div>
								<div class="col-12">
									<InputText style="width: 100%" class="p-inputtext-sm" type="text" v-model="filters.description" :placeholder="$t('global_keyword')" @input="onSearchInput" />
								</div>
							</div>
						</template>
						<template #body="slotProps">
							<div style="white-space: pre-wrap" class="logdetail-link" @click="onDetailClick(slotProps.data)">
								<span v-if="slotProps.data.description && slotProps.data.description.length > 50">{{slotProps.data.description.slice(0, 50)}} <span style="color: RGB(29,149,243); font-size: 1.5em;">......</span></span>
								<span v-else>{{ slotProps.data.description }}</span>
								<span v-if="slotProps.data.replyCount" style="margin-left: .5em; color: RGB(33,150,243);">
									<i class="fa fa-commenting" style="vertical-align: middle;"></i>
									<span style="margin-left: .2em; vertical-align: middle;">{{ slotProps.data.replyCount }}</span>
								</span>
							</div>
						</template>
					</Column>
					<Column header="">
						<template #header>
							<div style="white-space: nowrap;">{{ $t('global_log_attachment') }}</div>
						</template>
						<template #body="slotProps">
							<div v-if="slotProps.data.attachments && slotProps.data.attachments.length" style="white-space: nowrap;">
								<!-- <i class="fa fa-paperclip" style="color: orange;"></i> -->
								<img src="@/assets/images/attachment.png" style="vertical-align: middle" width="15" height="15" alt="Attachment">
								<span style="margin-left: 1px; vertical-align: middle;">{{ slotProps.data.attachments.length }}</span>
							</div>
						</template>
					</Column>
				</DataTable>
			</div>
		</div>
		<OverlayPanel ref="search">
            <div class="field grid">
				<label class="col-fixed" style="width: 100px">{{ $t('global_start_date') }}</label>
				<div class="col">
					<Calendar v-model="filters.startDate" :showIcon="true" dateFormat="yy-mm-dd" @date-select="onStartDateInput" />
				</div>
			</div>
			<div class="field grid">
				<label class="col-fixed" style="width: 100px">{{ $t('global_end_date') }}</label>
				<div class="col">
					<Calendar v-model="filters.endDate" :showIcon="true" dateFormat="yy-mm-dd" @date-select="onEndDateInput" />
				</div>
			</div>
        </OverlayPanel>
	</div>

</template>

<script>
import LogbookService from '../service/LogbookService';
import TagService from '../service/TagService';
import LogService from '../service/LogService';
// const dateFormat = require('dateformat');
import dateFormat from "dateformat";
import fileDownload from 'js-file-download';
import config from '@/config/configuration.js';

export default {
	data() {
		return {
			lazyParams: {},
			totalRecords: 0,
			loading: false,
			exporting: false,
			currentPageFirstIndex: 0,

			tags: [],
			categories: [],
			logbook: null,
			logs: null,
			filters: {},
			currentYear: new Date().getFullYear(),
			years: [],

			debounceTimer: null,
			refreshInterval: null,
			maxTimestamp: null,
		}
	},
	logbookService: null,
	tagService: null,
	logService: null,
	created() {
		this.logbookService = new LogbookService();
		this.tagService = new TagService();
		this.logService = new LogService();
	},
	mounted() {
		this.fetchLogbook();
		this.fetchTags();
		this.fetchCategories();
		
		this.resetLazyParams();

		let past = 10;
		let future = 1;
		for(let i = this.currentYear - past; i <= this.currentYear + future; i++) {
			this.years.push(i);
		}
	},
	activated() {
        // console.log("activated()");
		this.loadLazyData();
		this.startRefresh();
    },
	deactivated() {
        // console.log("deactivated()");
		this.stopRefresh();
    },
	beforeRouteLeave (to, from , next) {
		if(window.scrollY) {
			localStorage.setItem(config.localStorageLogScroll, window.scrollY);
		}
		next();
	},
	methods: {
		switchToFullDisplay() {
			this.$router.push({ name: 'logbookfull', params: { id: this.$route.params.id } });
		},
		fetchLogbook() {
			if(!this.$route.params.id) {
				console.log('Logbook id not found.');
				return;
			}

            this.logbookService.findLogbook(this.$route.params.id)
            .then(logbook => {
                this.logbook = logbook;
            });
        },
		fetchTags() {
            this.tagService.findTags(this.$route.params.id)
            .then(tags => {
                this.tags = tags;
            });
        },
		fetchCategories() {
            this.categories = JSON.parse(this.$t('logedit_catetory_options'));
        },
		restoreScroll() {
			let scroll = localStorage.getItem(config.localStorageLogScroll);
			if(scroll) {
				this.$nextTick(() => {
					window.scroll(0, scroll);
				});
				localStorage.removeItem(config.localStorageLogScroll);
			}
		},
		loadLazyData() {
			this.loading = true;
			this.logService.findLogs(this.$route.params.id, this.lazyParams)
			.then(data => {
				this.logs = data.entries;
				this.totalRecords = data.count;
				this.removeHTMLTags(this.logs);
				this.restoreScroll();
			}).catch(error => {
				if(error.response) {
					this.$toast.add({ severity: 'error', summary: this.$t('logbook_log_load_error'), detail: error.response.data.message });
				} else {
					this.$toast.add({ severity: 'error', summary: this.$t('logbook_log_load_error'), detail: error.message });
				}
			}).finally(() => {
				this.loading = false;
			});
		},
		removeHTMLTags(logs) {
			if(!logs || !logs.length) return;
			for(let log of logs) {
				if(!log.description) continue;
				if(log.encoding === 'HTML')
					log.description = log.description.replace(/(<([^>]+)>)/ig, ''); // Remove HTML tags
					log.description = log.description.replace(/&nbsp;/ig, ' '); // Remove the "&nbsp;" HTML entity
			}
		},
		onNewClick() {
			this.$router.push({ name: 'logcreate', params: { logbookid: this.$route.params.id } });
		},
		onCloneClick(log) {
			this.$router.push({ name: 'logcreate', params: { logbookid: this.$route.params.id }, query: { prototype: log._id } });
		},
		onDetailClick(log) {
			this.$router.push({ name: 'logdetail', params: { id: log._id } });
		},
		onRowClick(event) {
            if(!this.timeoutId) {
                this.timeoutId = setTimeout(() => {
                    this.timeoutId = null;
                    // simple click
                    // console.log('single click');
                    // this.onRowSingleClick(event);
                }, 200);//tolerance in ms
            } else{
                clearTimeout(this.timeoutId);
                this.timeoutId = null;
                // double click
                // console.log('double click');
                this.onRowDoubleClick(event);
            }
        },
		onRowDoubleClick(event) {
            let log = JSON.parse(JSON.stringify(event.data));
			this.$router.push({ name: 'logdetail', params: { id: log._id } });			
        },
		onReturnClick() {
			this.$router.push({name: 'home'});
		},
		onPage(event) {
            this.lazyParams.first = event.first;
			this.lazyParams.rows = event.rows;
			this.lazyParams.sortField = event.sortField;
			this.lazyParams.sortOrder = event.sortOrder;
            this.loadLazyData();
        },
        onSort(event) {
            this.lazyParams.first = event.first;
			this.lazyParams.rows = event.rows;
			this.lazyParams.sortField = event.sortField;
			this.lazyParams.sortOrder = event.sortOrder;
            this.loadLazyData();
        },
		onSearchInput() {
			this.debounce(() => this.search());
		},
		onStartDateInput() {
			this.filters.startDate = this.showDate(this.filters.startDate);
			this.search();
		},
		onEndDateInput() {
			this.filters.endDate = this.showDate(this.filters.endDate);
			this.search();
		},
		resetLazyParams() {
			this.lazyParams = {
				first: 0,
				rows: this.$refs.dt.rows,
				sortField: null,
				sortOrder: null,
				filters: null
			};
		},
		search() {
			this.resetLazyParams();
            this.lazyParams.filters = this.filters;
            this.loadLazyData();
        },
		resetSearch() {
			this.filters = {};
			this.resetLazyParams();
            this.loadLazyData();
        },
		toggleSearch(event) {
            this.$refs.search.toggle(event);
        },
		toggleExportMenu(event) {
			this.$refs.exportMenu.toggle(event);
		},
		async onExport(format) {
			if (!this.canExport) {
				this.$toast.add({ severity: 'error', summary: this.$t('global_fail'), detail: this.$t('logbook_export_no_permission') });
				return;
			}

			const exportOptions = {
				filters: this.filters && Object.keys(this.filters).length ? this.filters : null,
				sortField: this.lazyParams.sortField,
				sortOrder: this.lazyParams.sortOrder
			};

			this.exporting = true;
			try {
				const result = await this.logService.exportLogs(this.$route.params.id, exportOptions, format);
				fileDownload(result.blob, result.filename);
				this.$toast.add({ severity: 'success', summary: this.$t('global_success'), detail: this.$t('logbook_export_success') });
			} catch (error) {
				let detail = this.$t('logbook_export_error');
				if (error.response) {
					if (error.response.status === 403 || error.response.status === 401) {
						detail = this.$t('logbook_export_no_permission');
					} else if (error.response.data) {
						try {
							const text = await error.response.data.text();
							const parsed = JSON.parse(text);
							if (parsed && parsed.message) detail = parsed.message;
						} catch (e) {
							// keep default detail
						}
					}
				} else if (error.message) {
					detail = error.message;
				}
				this.$toast.add({ severity: 'error', summary: this.$t('global_fail'), detail });
			} finally {
				this.exporting = false;
			}
		},
		debounce(func, timeout = 500){
			if(this.debounceTimer) {
				clearTimeout(this.debounceTimer);
				this.debounceTimer = setTimeout(() => { 
					func.apply();
					this.debounceTimer = null;
				}, timeout); //tolerance in ms
			} else {
				this.debounceTimer = setTimeout(() => { 
					func.apply();
					this.debounceTimer = null;
				}, timeout); //tolerance in ms
			}
		},
		refreshData() {
            this.logService.findLastActive(this.$route.params.id).then((logTimestamp) => {
                if(!logTimestamp || !logTimestamp.lastActive) return;
                let lastActive = logTimestamp.lastActive; 

                if(this.maxTimestamp && new Date(lastActive).getTime() > new Date(this.maxTimestamp).getTime()) {
                    console.log("Detected update, refresh!");
                    this.loadLazyData();
                }

                // console.log(this.maxTimestamp);
                // console.log(lastActive);

                this.maxTimestamp = lastActive;
            });
        },
		startRefresh() {
			this.refreshInterval = setInterval(this.refreshData, 60000);
		},
		stopRefresh() {
			clearInterval(this.refreshInterval);
			this.refreshInterval = null;
		},
		rowClass(data) {
            if (!data) return
			let dateNow = new Date();

			if(data.draft) {
				return 'draft-row';
			}

			if(data.pinned) {
				return 'pinned-row';
			}

			if(data.updatedAt) {
				let updatedAt = new Date(data.updatedAt);
				if (updatedAt.getTime() > dateNow.getTime() - 3 * 60 * 1000) 
					return 'updated-row';
			}

			return null;
        },
		showDate(value) {
            return dateFormat(value, "yyyy-mm-dd");
        },
        showTime(value) {
            return dateFormat(value, "HH:MM");
        },
        showDateTime(value) {
            return dateFormat(value, "yyyy-mm-dd HH:MM");
        },
	},
	computed: {
        userInfo() {
            return this.$store.state.authentication.user;
		},
		isAdmin() {
			return this.userInfo && this.userInfo.admin === true;
		},
		canExport() {
			if (!this.userInfo) return false;
			if (this.isAdmin) return true;
			if (this.logbook && this.logbook.admins && this.logbook.admins.includes(this.userInfo.email)) {
				return true;
			}
			return false;
		},
		exportMenuItems() {
			return [
				{
					label: this.$t('logbook_export_excel'),
					icon: 'pi pi-file-excel',
					command: () => this.onExport('xlsx')
				},
				{
					label: this.$t('logbook_export_word'),
					icon: 'pi pi-file-word',
					command: () => this.onExport('docx')
				},
				{
					label: this.$t('logbook_export_csv'),
					icon: 'pi pi-file',
					command: () => this.onExport('csv')
				},
				{
					label: this.$t('logbook_export_pdf'),
					icon: 'pi pi-file-pdf',
					command: () => this.onExport('pdf')
				}
			];
		},
    },
	watch: {
		'$i18n.locale'() {
            this.fetchCategories();
        },
	},
}
</script>

<style scoped>
	.logdetail-link:hover {
		text-decoration: underline;
		cursor: pointer;
		color: RGB(29,149,243);
	}

	:deep(.updated-row) {
		background-color: powderblue !important;
	}

	:deep(.draft-row) {
		background-color: RGB(255, 208, 208) !important;
	}

	:deep(.pinned-row) {
	background-color: #f1f8e9 !important;
}
</style>
